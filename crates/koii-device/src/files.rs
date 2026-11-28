use midir::{Ignore, MidiInput, MidiInputConnection, MidiOutput, MidiOutputConnection};
use serde_json::{json, Map, Value};
use std::fmt;
use std::fs::{File, OpenOptions, TryLockError};
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};

const MANUFACTURER: [u8; 3] = [0x00, 0x20, 0x76];
const SOUNDS_NODE: u16 = 1000;
pub const PROJECTS_NODE: u16 = 2000;
const TIMEOUT: Duration = Duration::from_secs(3);
const DEBUG_GRACE: Duration = Duration::from_millis(2500);
const PAGE_PAUSE: Duration = Duration::from_millis(6);
const WRITE_TIMEOUT: Duration = Duration::from_secs(15);
const PREFLIGHT: Duration = Duration::from_millis(1200);
const WRITE_SETTLE: Duration = Duration::from_millis(50);
const SOUND_CREATE_FLAGS: u8 = 5;
pub const DEVICE_RATE: u32 = 46_875;

#[derive(Debug, Clone, Eq, PartialEq)]
pub struct DeviceError(pub String);

impl fmt::Display for DeviceError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for DeviceError {}

fn error(message: impl Into<String>) -> DeviceError {
    DeviceError(message.into())
}

#[derive(Debug, Clone, Eq, PartialEq)]
pub struct Node {
    pub id: u16,
    pub name: String,
    pub bytes: u32,
    pub flags: u8,
}

#[derive(Debug, Clone)]
pub struct Sound {
    pub slot: u16,
    pub name: String,
    pub bytes: u32,
    pub metadata: Value,
}

impl Sound {
    fn from_node(node: Node, metadata: Value) -> Self {
        let name = metadata["name"]
            .as_str()
            .filter(|name| !name.is_empty())
            .map_or(node.name, str::to_owned);
        Self {
            slot: node.id,
            name,
            bytes: node.bytes,
            metadata,
        }
    }

    pub fn channels(&self) -> u16 {
        integer(&self.metadata["channels"])
            .and_then(|value| u16::try_from(value).ok())
            .filter(|n| *n != 0)
            .unwrap_or(1)
    }

    pub fn sample_rate(&self) -> u32 {
        integer(&self.metadata["samplerate"])
            .filter(|rate| *rate != 0)
            .unwrap_or(DEVICE_RATE)
    }

    pub fn seconds(&self) -> f64 {
        f64::from(self.bytes) / (2.0 * f64::from(self.channels())) / f64::from(self.sample_rate())
    }

    pub fn crc(&self) -> Option<u32> {
        integer(&self.metadata["crc"])
    }

    fn verify(&self, pcm: &[u8]) -> Result<(), DeviceError> {
        if self
            .crc()
            .is_some_and(|expected| crc32fast::hash(pcm) != expected)
        {
            return Err(error(format!(
                "slot {} arrived damaged (checksum mismatch); try again",
                self.slot
            )));
        }
        Ok(())
    }
}

fn integer(value: &Value) -> Option<u32> {
    match value {
        Value::Number(number) => number.as_u64().and_then(|n| u32::try_from(n).ok()),
        Value::String(text) => text.trim().parse().ok(),
        _ => None,
    }
}

fn pack7(bytes: &[u8]) -> Vec<u8> {
    let mut result = Vec::with_capacity(bytes.len() + bytes.len().div_ceil(7));
    for chunk in bytes.chunks(7) {
        let flags = chunk
            .iter()
            .enumerate()
            .fold(0, |bits, (i, byte)| bits | ((byte >> 7) << i));
        result.push(flags);
        result.extend(chunk.iter().map(|byte| byte & 0x7f));
    }
    result
}

fn unpack7(bytes: &[u8]) -> Vec<u8> {
    bytes
        .chunks(8)
        .flat_map(|chunk| {
            chunk[1..]
                .iter()
                .enumerate()
                .map(|(offset, byte)| byte | (((chunk[0] >> offset) & 1) << 7))
        })
        .collect()
}

/// Decode a spontaneous EP-133 metadata notification, excluding command replies.
pub fn metadata_event(frame: &[u8]) -> Option<(u16, Value)> {
    let packed = frame
        .strip_prefix(&[0xf0, 0, 0x20, 0x76, 0x33, 0x40, 0x40, 0, 0x05])?
        .strip_suffix(&[0xf7])?;
    let raw = unpack7(packed);
    let [0x03, high, low, metadata @ ..] = raw.as_slice() else {
        return None;
    };
    let metadata = text(metadata);
    Some((
        u16::from_be_bytes([*high, *low]),
        serde_json::from_str(&metadata).ok()?,
    ))
}

fn build_request(id: u16, payload: &[u8]) -> Vec<u8> {
    let mut frame = vec![
        0xf0,
        0x00,
        0x20,
        0x76,
        0x33,
        0x40,
        0x60 | ((id >> 7) as u8 & 0x1f),
        id as u8 & 0x7f,
        0x05,
    ];
    frame.extend(pack7(payload));
    frame.push(0xf7);
    frame
}

fn match_response(frame: &[u8], id: u16) -> Result<Option<(u8, Vec<u8>)>, DeviceError> {
    let Some(data) = frame
        .strip_prefix(&[0xf0])
        .and_then(|data| data.strip_suffix(&[0xf7]))
    else {
        return Ok(None);
    };
    if !data.starts_with(&MANUFACTURER) {
        return Ok(None);
    }
    if data.get(4) == Some(&0x33) {
        let text = String::from_utf8_lossy(&data[5..]);
        return Err(error(format!(
            "the EP-133 reported an internal error ({}). Stop, switch it off and on again, \
             and close any other tool talking to it (such as TE's EP Sample Tool) before retrying",
            text.trim(),
        )));
    }
    if data.len() < 9
        || data[4..8] != [0x40, 0x20 | ((id >> 7) as u8 & 0x1f), id as u8 & 0x7f, 0x05]
    {
        return Ok(None);
    }
    Ok(Some((data[8], unpack7(&data[9..]))))
}

/// An EP-133 MIDI System Exclusive transport, including the frame delimiters.
pub trait DeviceWire {
    fn send(&mut self, frame: &[u8]) -> Result<(), DeviceError>;
    fn receive(&mut self, timeout: Duration) -> Result<Option<Vec<u8>>, DeviceError>;
}

struct MidiWire {
    _input: MidiInputConnection<()>,
    output: MidiOutputConnection,
    frames: Receiver<Vec<u8>>,
}

impl MidiWire {
    fn open() -> Result<Self, DeviceError> {
        let mut input =
            MidiInput::new("koii studio file input").map_err(|e| error(e.to_string()))?;
        let output =
            MidiOutput::new("koii studio file output").map_err(|e| error(e.to_string()))?;
        let input_port = input
            .ports()
            .into_iter()
            .find(|port| {
                input
                    .port_name(port)
                    .is_ok_and(|name| name.to_lowercase().contains("ep-133"))
            })
            .ok_or_else(|| no_port("input"))?;
        let output_port = output
            .ports()
            .into_iter()
            .find(|port| {
                output
                    .port_name(port)
                    .is_ok_and(|name| name.to_lowercase().contains("ep-133"))
            })
            .ok_or_else(|| no_port("output"))?;
        input.ignore(Ignore::TimeAndActiveSense);
        let (tx, frames) = mpsc::sync_channel(128);
        let input = input
            .connect(
                &input_port,
                "koii studio file input",
                move |_, bytes, _| {
                    if bytes.first() == Some(&0xf0) {
                        let _ = tx.try_send(bytes.to_vec());
                    }
                },
                (),
            )
            .map_err(|e| error(e.to_string()))?;
        let output = output
            .connect(&output_port, "koii studio file output")
            .map_err(|e| error(e.to_string()))?;
        Ok(Self {
            _input: input,
            output,
            frames,
        })
    }
}

impl DeviceWire for MidiWire {
    fn send(&mut self, frame: &[u8]) -> Result<(), DeviceError> {
        self.output
            .send(frame)
            .map_err(|e| error(format!("MIDI send failed: {e}")))
    }

    fn receive(&mut self, timeout: Duration) -> Result<Option<Vec<u8>>, DeviceError> {
        match self.frames.recv_timeout(timeout) {
            Ok(frame) => Ok(Some(frame)),
            Err(RecvTimeoutError::Timeout) => Ok(None),
            Err(RecvTimeoutError::Disconnected) => Err(error("the EP-133 MIDI input closed")),
        }
    }
}

fn no_port(direction: &str) -> DeviceError {
    error(format!(
        "no EP-133 MIDI {direction} found. Is it plugged in?"
    ))
}

impl DeviceWire for Box<dyn DeviceWire> {
    fn send(&mut self, frame: &[u8]) -> Result<(), DeviceError> {
        (**self).send(frame)
    }

    fn receive(&mut self, timeout: Duration) -> Result<Option<Vec<u8>>, DeviceError> {
        (**self).receive(timeout)
    }
}

/// A file session held under the shared EP-133 lock.
pub type DeviceSession = Session<Box<dyn DeviceWire>>;

pub struct Session<T> {
    wire: T,
    next: u16,
    pause: Duration,
    preflight: Duration,
    settle: Duration,
}

#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum UploadProgress {
    Opened,
    Writing { done: usize, total: usize },
}

impl<T: DeviceWire> Session<T> {
    fn request(&mut self, payload: &[u8]) -> Result<Vec<u8>, DeviceError> {
        self.command(payload, TIMEOUT)
    }

    fn command(&mut self, payload: &[u8], timeout: Duration) -> Result<Vec<u8>, DeviceError> {
        self.command_while(payload, timeout, None)
    }

    fn command_while(
        &mut self,
        payload: &[u8],
        timeout: Duration,
        current: Option<&dyn Fn() -> bool>,
    ) -> Result<Vec<u8>, DeviceError> {
        let (status, data) = self.request_for_while(payload, timeout, current)?;
        if status == 0 {
            Ok(data)
        } else {
            Err(rejected(status, &data))
        }
    }

    fn request_for(
        &mut self,
        payload: &[u8],
        timeout: Duration,
    ) -> Result<(u8, Vec<u8>), DeviceError> {
        self.request_for_while(payload, timeout, None)
    }

    fn request_for_while(
        &mut self,
        payload: &[u8],
        timeout: Duration,
        current: Option<&dyn Fn() -> bool>,
    ) -> Result<(u8, Vec<u8>), DeviceError> {
        if current.is_some_and(|check| !check()) {
            return Err(error("sample preview superseded"));
        }
        let id = self.next & 0xfff;
        self.next = self.next.wrapping_add(1);
        self.wire.send(&build_request(id, payload))?;

        let deadline = Instant::now() + timeout;
        while let Some(frame) = self.receive_until(deadline, current)? {
            if let Some(matched) = match_response(&frame, id)? {
                return Ok(matched);
            }
        }
        let grace = Instant::now() + DEBUG_GRACE;
        while let Some(frame) = self.receive_until(grace, current)? {
            match_response(&frame, id)?;
        }
        Err(error("the EP-133 didn't answer. Is TE's EP Sample Tool open? If so, close it; otherwise switch the device off and on again"))
    }

    fn receive_until(
        &mut self,
        deadline: Instant,
        current: Option<&dyn Fn() -> bool>,
    ) -> Result<Option<Vec<u8>>, DeviceError> {
        while let Some(left) = deadline.checked_duration_since(Instant::now()) {
            if current.is_some_and(|check| !check()) {
                return Err(error("sample preview superseded"));
            }
            let wait = if current.is_some() {
                left.min(Duration::from_millis(20))
            } else {
                left
            };
            let frame = self.wire.receive(wait)?;
            if frame.is_some() || current.is_none() {
                return Ok(frame);
            }
        }
        Ok(None)
    }

    fn init(&mut self) -> Result<usize, DeviceError> {
        let bytes = self.request(&[0x01, 0x01, 0x00, 0x40, 0x00, 0x00])?;
        Ok(if bytes.len() >= 5 {
            size_at(&bytes, 1) as usize
        } else {
            512
        })
    }

    fn list(&mut self, node: u16) -> Result<Vec<Node>, DeviceError> {
        let mut entries = Vec::new();
        for page in 0..=u16::MAX {
            let [p1, p0] = page.to_be_bytes();
            let [n1, n0] = node.to_be_bytes();
            let reply = self.request(&[0x04, p1, p0, n1, n0])?;
            if reply.len() <= 2 {
                return Ok(entries);
            }
            let actual = word(&reply);
            if actual != page {
                return Err(error(format!(
                    "listing came back out of order (page {actual}, wanted {page})"
                )));
            }
            let mut rest = &reply[2..];
            while rest.len() >= 7 {
                let end = rest[7..]
                    .iter()
                    .position(|byte| *byte == 0)
                    .map_or(rest.len(), |n| n + 7);
                entries.push(Node {
                    id: word(rest),
                    flags: rest[2],
                    bytes: size_at(rest, 3),
                    name: text(&rest[7..end]),
                });
                rest = rest.get(end + 1..).unwrap_or_default();
            }
        }
        Err(error("the EP-133 returned too many directory pages"))
    }

    pub fn metadata(&mut self, node: u16) -> Result<Value, DeviceError> {
        let [n1, n0] = node.to_be_bytes();
        let mut raw = String::new();
        for page in 0..=u16::MAX {
            let [p1, p0] = page.to_be_bytes();
            let reply = self.request(&[0x07, 0x02, n1, n0, p1, p0])?;
            if reply.len() <= 2 {
                break;
            }
            if word(&reply) != page {
                return Err(error("metadata came back out of order"));
            }
            raw.push_str(&text(&reply[2..]));
            if reply.last() == Some(&0) {
                break;
            }
        }
        Ok(if raw.is_empty() {
            json!({})
        } else {
            serde_json::from_str(&raw).unwrap_or_else(|_| json!({"_raw": raw}))
        })
    }

    /// A missing node is a clean device rejection, distinct from transport trouble.
    pub fn try_stat(&mut self, node: u16) -> Result<Option<Node>, DeviceError> {
        let [hi, lo] = node.to_be_bytes();
        let (status, reply) = self.request_for(&[0x0b, hi, lo], TIMEOUT)?;
        if status != 0 {
            return Ok(None);
        }
        parse_stat(node, &reply).map(Some)
    }

    fn stat(&mut self, node: u16) -> Result<Node, DeviceError> {
        let [hi, lo] = node.to_be_bytes();
        parse_stat(node, &self.request(&[0x0b, hi, lo])?)
    }

    pub fn sound_slots(&mut self) -> Result<Vec<u16>, DeviceError> {
        Ok(self
            .list(SOUNDS_NODE)?
            .into_iter()
            .map(|node| node.id)
            .filter(|slot| (1..=999).contains(slot))
            .collect())
    }

    pub fn sound(&mut self, slot: u16) -> Result<Option<Sound>, DeviceError> {
        check_slot(slot)?;
        let Some(node) = self
            .list(SOUNDS_NODE)?
            .into_iter()
            .find(|node| node.id == slot)
        else {
            return Ok(None);
        };
        Ok(Some(Sound::from_node(node, self.metadata(slot)?)))
    }

    pub fn preflight(&mut self) -> Result<(), DeviceError> {
        let deadline = Instant::now() + self.preflight;
        let mut remaining = self.preflight;
        while let Some(frame) = self.wire.receive(remaining)? {
            match_response(&frame, 0)
                .map_err(|error| DeviceError(format!("{} (before writing)", error.0)))?;
            let Some(time_left) = deadline.checked_duration_since(Instant::now()) else {
                break;
            };
            remaining = time_left;
        }
        Ok(())
    }

    fn write(
        &mut self,
        node: u16,
        parent: u16,
        data: &[u8],
        name: &str,
        flags: u8,
        progress: &mut impl FnMut(UploadProgress),
    ) -> Result<(), DeviceError> {
        let chunk = put_payload_bytes(self.init()?);
        let bytes = u32::try_from(data.len()).map_err(|_| error("the sound is too large"))?;
        if data.len().div_ceil(chunk) > u16::MAX as usize {
            return Err(error("the file exceeds the EP-133 write page limit"));
        }

        let mut request = vec![0x02, 0x00, flags];
        request.extend(node.to_be_bytes());
        request.extend(parent.to_be_bytes());
        request.extend(bytes.to_be_bytes());
        request.extend(name.as_bytes());
        request.push(0);
        let opened = self.command(&request, WRITE_TIMEOUT)?;
        if opened.len() >= 2 && word(&opened) != node {
            return Err(error(format!(
                "the device opened node {}, not {node}; stopped",
                word(&opened)
            )));
        }
        progress(UploadProgress::Opened);
        let mut page = 0_u16;
        for (size, payload) in data.chunks(chunk).enumerate() {
            let [hi, lo] = page.to_be_bytes();
            let mut write_page = Vec::with_capacity(4 + payload.len());
            write_page.extend([0x02, 0x01, hi, lo]);
            write_page.extend_from_slice(payload);
            self.command(&write_page, WRITE_TIMEOUT)?;
            progress(UploadProgress::Writing {
                done: size * chunk + payload.len(),
                total: data.len(),
            });
            page += 1;
            thread::sleep(self.pause);
        }
        let [hi, lo] = page.to_be_bytes();
        self.command(&[0x02, 0x01, hi, lo], WRITE_TIMEOUT)?;
        thread::sleep(self.settle);
        self.init()?;
        Ok(())
    }

    pub fn set_metadata(
        &mut self,
        node: u16,
        values: &Map<String, Value>,
    ) -> Result<(), DeviceError> {
        validate_metadata(values)?;
        let [hi, lo] = node.to_be_bytes();
        let mut body = vec![0x07, 0x01, hi, lo];
        body.extend(serde_json::to_vec(values).map_err(|source| error(source.to_string()))?);
        body.push(0);
        self.request(&body).map(|_| ())
    }

    pub fn upload_sound(
        &mut self,
        slot: u16,
        pcm: &[u8],
        name: &str,
        channels: u16,
        settings: &Map<String, Value>,
        mut progress: impl FnMut(UploadProgress),
    ) -> Result<Sound, DeviceError> {
        validate_upload(slot, pcm, channels, settings)?;
        let name = clean_sample_name(name);
        self.preflight()?;
        self.write(
            slot,
            SOUNDS_NODE,
            pcm,
            &format!("{slot:03}.pcm"),
            SOUND_CREATE_FLAGS,
            &mut progress,
        )?;
        let mut stored_settings = settings.clone();
        stored_settings.insert("samplerate".to_owned(), json!(DEVICE_RATE));
        stored_settings.insert("channels".to_owned(), json!(channels));
        stored_settings.insert("format".to_owned(), json!("s16"));
        stored_settings.insert("name".to_owned(), json!(name));
        self.set_metadata(slot, &stored_settings)?;
        let metadata = self.metadata(slot)?;
        let mut info = self.stat(slot)?;
        info.name = name;
        let sound = Sound::from_node(info, metadata);
        let crc_matches = sound.crc() == Some(crc32fast::hash(pcm));
        if sound.bytes as usize != pcm.len() || !crc_matches {
            return Err(error(format!(
                "slot {slot} didn't store the sound intact (size {} of {}, checksum {})",
                sound.bytes,
                pcm.len(),
                if crc_matches { "matches" } else { "differs" }
            )));
        }
        Ok(sound)
    }

    pub fn delete_sound(&mut self, slot: u16) -> Result<(), DeviceError> {
        check_slot(slot)?;
        self.preflight()?;
        let [hi, lo] = slot.to_be_bytes();
        self.command(&[0x06, hi, lo], Duration::from_secs(10))?;
        if self.list(SOUNDS_NODE)?.iter().any(|node| node.id == slot) {
            return Err(error(format!(
                "slot {slot} is still listed after deleting it"
            )));
        }
        Ok(())
    }

    /// Wait for the physical device to apply metadata. Emulated devices apply it immediately.
    pub fn wait_applied(&self) {
        if self.settle != Duration::ZERO {
            thread::sleep(Duration::from_millis(300));
        }
    }

    fn read(&mut self, node: u16) -> Result<(Vec<u8>, Node), DeviceError> {
        self.read_while(node, None)
    }

    fn read_while(
        &mut self,
        node: u16,
        current: Option<&dyn Fn() -> bool>,
    ) -> Result<(Vec<u8>, Node), DeviceError> {
        let [n1, n0] = node.to_be_bytes();
        let reply = self.command_while(&[0x03, 0x00, n1, n0, 0, 0, 0, 0], TIMEOUT, current)?;
        if reply.len() < 7 {
            return Err(error(format!("couldn't open node {node}")));
        }
        let info = Node {
            id: node,
            flags: reply[2],
            bytes: size_at(&reply, 3),
            name: text(&reply[7..]),
        };
        let mut data = Vec::new();
        for page in 0..=u16::MAX {
            if data.len() >= info.bytes as usize {
                data.truncate(info.bytes as usize);
                return Ok((data, info));
            }
            let [p1, p0] = page.to_be_bytes();
            let reply = self.command_while(&[0x03, 0x01, p1, p0], TIMEOUT, current)?;
            if reply.len() < 2 || word(&reply) != page {
                return Err(error(format!(
                    "reading node {node} went out of step at page {page}"
                )));
            }
            if reply.len() == 2 {
                return Err(error(format!(
                    "node {node} ended after {} of the {} bytes it said it holds",
                    data.len(),
                    info.bytes,
                )));
            }
            data.extend_from_slice(&reply[2..]);
            thread::sleep(self.pause);
        }
        if data.len() >= info.bytes as usize {
            data.truncate(info.bytes as usize);
            Ok((data, info))
        } else {
            Err(error(format!("node {node} exceeded the EP-133 page limit")))
        }
    }
}

fn rejected(status: u8, data: &[u8]) -> DeviceError {
    let reason = String::from_utf8_lossy(data);
    let reason = reason.trim_matches(['\0', ' ']);
    if reason.is_empty() {
        error(format!("the EP-133 refused the request: status {status}"))
    } else {
        error(format!("the EP-133 refused the request: {reason}"))
    }
}

fn parse_stat(node: u16, reply: &[u8]) -> Result<Node, DeviceError> {
    if reply.len() < 9 || word(reply) != node {
        return Err(error(format!("unexpected answer about node {node}")));
    }
    Ok(Node {
        id: node,
        flags: reply[4],
        bytes: size_at(reply, 5),
        name: text(&reply[9..]),
    })
}

fn put_payload_bytes(chunk: usize) -> usize {
    let budget = chunk.saturating_sub(6);
    if budget <= 11 {
        433
    } else {
        let available = budget - 12;
        (available - available / 8).max(1)
    }
}

fn validate_metadata(values: &Map<String, Value>) -> Result<(), DeviceError> {
    for key in ["sound.playmode", "time.mode"] {
        if values.get(key).is_some_and(|value| !value.is_string()) {
            return Err(error(format!("{key} must be written as a string")));
        }
    }
    if values.contains_key("sound.playmode") && !values.contains_key("envelope.release") {
        return Err(error(
            "sound.playmode must be written together with envelope.release",
        ));
    }
    Ok(())
}

pub fn validate_upload(
    slot: u16,
    pcm: &[u8],
    channels: u16,
    settings: &Map<String, Value>,
) -> Result<(), DeviceError> {
    check_slot(slot)?;
    if !matches!(channels, 1 | 2) || !pcm.len().is_multiple_of(usize::from(channels) * 2) {
        return Err(error("audio must be whole 16-bit frames, mono or stereo"));
    }
    validate_metadata(settings)
}

pub fn clean_sample_name(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|character| {
            if character == ' ' || character.is_ascii_graphic() {
                character
            } else {
                '_'
            }
        })
        .collect();
    let cleaned = cleaned.trim();
    if cleaned.is_empty() {
        "koii sound".to_owned()
    } else {
        cleaned.chars().take(16).collect()
    }
}

fn word(bytes: &[u8]) -> u16 {
    u16::from_be_bytes([bytes[0], bytes[1]])
}

fn size_at(bytes: &[u8], start: usize) -> u32 {
    u32::from_be_bytes([
        bytes[start],
        bytes[start + 1],
        bytes[start + 2],
        bytes[start + 3],
    ])
}

fn text(bytes: &[u8]) -> String {
    String::from_utf8_lossy(bytes.split(|byte| *byte == 0).next().unwrap_or_default()).into_owned()
}

fn device_lock(path: &Path, operation: &str) -> Result<File, DeviceError> {
    let mut file = OpenOptions::new()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(path)
        .map_err(|e| error(format!("{}: {e}", path.display())))?;
    let deadline = Instant::now() + Duration::from_secs(15);
    loop {
        match file.try_lock() {
            Ok(()) => break,
            Err(TryLockError::WouldBlock) if Instant::now() < deadline => {
                thread::sleep(Duration::from_millis(100))
            }
            Err(TryLockError::WouldBlock) => {
                let mut owner = String::new();
                let _ = file.read_to_string(&mut owner);
                let owner = if owner.trim().is_empty() {
                    "another program"
                } else {
                    owner.trim()
                };
                return Err(error(format!(
                    "the EP-133's file system is busy ({owner}); try again when it's finished"
                )));
            }
            Err(e) => return Err(error(format!("{}: {e}", path.display()))),
        }
    }
    file.set_len(0)
        .and_then(|_| file.seek(SeekFrom::Start(0)))
        .map_err(|e| error(e.to_string()))?;
    writeln!(file, "koii-studio:{operation} pid={}", std::process::id())
        .map_err(|e| error(e.to_string()))?;
    Ok(file)
}

type Connector = dyn Fn() -> Result<Box<dyn DeviceWire>, DeviceError> + Send + Sync;

#[derive(Clone)]
pub struct DeviceFiles {
    lock_path: PathBuf,
    connector: Arc<Connector>,
    physical: bool,
}

impl Default for DeviceFiles {
    fn default() -> Self {
        let root = if cfg!(unix) {
            PathBuf::from("/tmp")
        } else {
            std::env::temp_dir()
        };
        Self {
            lock_path: root.join("ep-device.lock"),
            connector: Arc::new(|| Ok(Box::new(MidiWire::open()?))),
            physical: true,
        }
    }
}

impl DeviceFiles {
    /// Create a client for an alternative transport. It must apply writes immediately.
    pub fn with_connector(
        lock_path: PathBuf,
        connector: impl Fn() -> Result<Box<dyn DeviceWire>, DeviceError> + Send + Sync + 'static,
    ) -> Self {
        Self {
            lock_path,
            connector: Arc::new(connector),
            physical: false,
        }
    }

    /// Give the EP-133 time to finish a project change before starting playback.
    pub fn wait_project(&self) {
        if self.physical {
            thread::sleep(Duration::from_secs(6));
        }
    }

    pub fn with_session<T, E>(
        &self,
        owner: &str,
        adapt: impl Fn(DeviceError) -> E,
        action: impl FnOnce(&mut DeviceSession) -> Result<T, E>,
    ) -> Result<T, E> {
        let _guard = device_lock(&self.lock_path, owner).map_err(&adapt)?;
        let duration = |physical| {
            if self.physical {
                physical
            } else {
                Duration::ZERO
            }
        };
        let mut session = Session {
            wire: (self.connector)().map_err(&adapt)?,
            next: 0x300,
            pause: duration(PAGE_PAUSE),
            preflight: duration(PREFLIGHT),
            settle: duration(WRITE_SETTLE),
        };
        session.init().map_err(adapt)?;
        action(&mut session)
    }

    fn session<T>(
        &self,
        owner: &str,
        action: impl FnOnce(&mut DeviceSession) -> Result<T, DeviceError>,
    ) -> Result<T, DeviceError> {
        self.with_session(owner, std::convert::identity, action)
    }

    pub fn list_sounds(&self, metadata: bool) -> Result<Vec<Sound>, DeviceError> {
        self.list_sounds_with_metadata(|_| metadata)
    }

    pub fn list_sounds_with_metadata(
        &self,
        needs_metadata: impl Fn(u16) -> bool,
    ) -> Result<Vec<Sound>, DeviceError> {
        self.session("list_sounds", |session| {
            let mut sounds = Vec::new();
            for node in session
                .list(SOUNDS_NODE)?
                .into_iter()
                .filter(|node| (1..=999).contains(&node.id))
            {
                let data = if needs_metadata(node.id) {
                    session.metadata(node.id)?
                } else {
                    json!({})
                };
                sounds.push(Sound::from_node(node, data));
            }
            sounds.sort_by_key(|sound| sound.slot);
            Ok(sounds)
        })
    }

    pub fn read_sound(&self, slot: u16) -> Result<(Vec<u8>, Sound), DeviceError> {
        self.read_sound_inner(slot, None)
    }

    pub fn read_sound_while(
        &self,
        slot: u16,
        keep_reading: impl Fn() -> bool,
    ) -> Result<(Vec<u8>, Sound), DeviceError> {
        self.read_sound_inner(slot, Some(&keep_reading))
    }

    fn read_sound_inner(
        &self,
        slot: u16,
        current: Option<&dyn Fn() -> bool>,
    ) -> Result<(Vec<u8>, Sound), DeviceError> {
        check_slot(slot)?;
        self.session("read_sound", |session| {
            if current.is_some_and(|check| !check()) {
                return Err(error("sample preview superseded"));
            }
            let metadata = session.metadata(slot)?;
            let (pcm, node) = session.read_while(slot, current)?;
            let sound = Sound::from_node(node, metadata);
            sound.verify(&pcm)?;
            Ok((pcm, sound))
        })
    }

    pub fn sound_info(&self, slot: u16) -> Result<Sound, DeviceError> {
        check_slot(slot)?;
        self.session("sound_info", |session| {
            let node = session.stat(slot)?;
            Ok(Sound::from_node(node, session.metadata(slot)?))
        })
    }

    pub fn list_projects(&self) -> Result<Vec<Node>, DeviceError> {
        self.session("list_projects", |session| session.list(PROJECTS_NODE))
    }

    pub fn read_project(&self, node: u16) -> Result<(Vec<u8>, Node), DeviceError> {
        self.session("read_project", |session| session.read(node))
    }

    pub fn audition(&self, slot: u16) -> Result<(), DeviceError> {
        check_slot(slot)?;
        self.session("audition", |session| {
            let [hi, lo] = slot.to_be_bytes();
            session.request(&[0x05, 0x01, hi, lo]).map(|_| ())
        })
    }
}

fn check_slot(slot: u16) -> Result<(), DeviceError> {
    if (1..=999).contains(&slot) {
        Ok(())
    } else {
        Err(error(format!("sample slots are 1–999, not {slot}")))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::VecDeque;

    struct FakeWire {
        responses: VecDeque<(Vec<u8>, Vec<u8>)>,
        next: Option<Vec<u8>>,
    }

    impl DeviceWire for FakeWire {
        fn send(&mut self, frame: &[u8]) -> Result<(), DeviceError> {
            let (request, data) = self.responses.pop_front().expect("unexpected request");
            let id = u16::from(frame[6] & 0x1f) << 7 | u16::from(frame[7]);
            assert_eq!(frame, build_request(id, &request));
            let mut reply = vec![
                0xf0,
                0,
                0x20,
                0x76,
                0x33,
                0x40,
                0x20 | frame[6] & 0x1f,
                frame[7],
                5,
                0,
            ];
            reply.extend(pack7(&data));
            reply.push(0xf7);
            self.next = Some(reply);
            Ok(())
        }

        fn receive(&mut self, _: Duration) -> Result<Option<Vec<u8>>, DeviceError> {
            Ok(self.next.take())
        }
    }

    fn session(trace: &[(&[u8], &[u8])]) -> Session<FakeWire> {
        Session {
            wire: FakeWire {
                responses: trace
                    .iter()
                    .map(|(query, reply)| (query.to_vec(), reply.to_vec()))
                    .collect(),
                next: None,
            },
            next: 0x300,
            pause: Duration::ZERO,
            preflight: Duration::ZERO,
            settle: Duration::ZERO,
        }
    }

    #[test]
    fn sysex_packing_preserves_all_byte_values_and_rejects_debug_frames() {
        let bytes: Vec<_> = (0..=255).collect();
        assert_eq!(unpack7(&pack7(&bytes)), bytes);
        assert_eq!(
            build_request(0x300, &[0x80, 0xff]),
            [0xf0, 0, 0x20, 0x76, 0x33, 0x40, 0x66, 0, 5, 3, 0, 0x7f, 0xf7]
        );
        assert!(
            match_response(&[0xf0, 0, 0x20, 0x76, 0x33, 0x33, b'!', 0xf7], 0x300)
                .unwrap_err()
                .0
                .contains("internal error")
        );
    }

    #[test]
    fn decodes_live_pad_selection_and_ignores_file_replies() {
        let event = [
            0xf0, 0, 0x20, 0x76, 0x33, 0x40, 0x40, 0, 5, 0, 3, 0x20, 8, 0x7b, 0x22, 0x61, 0x63, 0,
            0x74, 0x69, 0x76, 0x65, 0x22, 0x3a, 0x38, 0, 0x32, 0x30, 0x37, 0x7d, 0xf7,
        ];
        assert_eq!(
            metadata_event(&event),
            Some((8200, json!({"active": 8207})))
        );
        let mut reply = event;
        reply[6] = 0x26;
        assert_eq!(metadata_event(&reply), None);
    }

    #[test]
    fn read_stops_at_declared_size_and_validates_crc() {
        let mut fake = session(&[
            (&[3, 0, 0, 7, 0, 0, 0, 0], &[0, 7, 5, 0, 0, 0, 3, b'k', 0]),
            (&[3, 1, 0, 0], &[0, 0, 130, 1, 255, 0]),
        ]);
        let (pcm, info) = fake.read(7).unwrap();
        assert_eq!(pcm, [130, 1, 255]);
        assert!(fake.wire.responses.is_empty());
        Sound::from_node(info.clone(), json!({"crc": crc32fast::hash(&pcm)}))
            .verify(&pcm)
            .unwrap();
        assert!(Sound::from_node(info, json!({"crc": 0}))
            .verify(&pcm)
            .is_err());
    }

    #[test]
    fn a_short_page_is_reported_instead_of_reading_past_the_end() {
        let mut fake = session(&[
            (&[3, 0, 0, 7, 0, 0, 0, 0], &[0, 7, 5, 0, 0, 0, 3, b'k', 0]),
            (&[3, 1, 0, 0], &[0, 0]),
        ]);
        assert!(fake
            .read(7)
            .unwrap_err()
            .0
            .contains("ended after 0 of the 3 bytes"));
    }

    #[test]
    fn upload_sends_all_pages_and_refuses_mismatched_readback() {
        let pcm = vec![0x89; 434];
        let init = [1, 1, 0, 0x40, 0, 0];
        let budget = [0, 0, 0, 2, 0];
        let mut first_page = vec![2, 1, 0, 0];
        first_page.extend(&pcm[..433]);
        let settings = b"\x07\x01\x02\x59{\"channels\":1,\"format\":\"s16\",\"name\":\"Ki_ck\",\"samplerate\":46875}\0";
        for crc in [crc32fast::hash(&pcm), 0] {
            let metadata = format!("\0\0{{\"crc\":{crc}}}\0");
            let mut fake = session(&[
                (&init, &budget),
                (b"\x02\0\x05\x02\x59\x03\xe8\0\0\x01\xb2601.pcm\0", &[2, 89]),
                (&first_page, &[]),
                (&[2, 1, 0, 1, 0x89], &[]),
                (&[2, 1, 0, 2], &[]),
                (&init, &budget),
                (settings, &[]),
                (&[7, 2, 2, 89, 0, 0], metadata.as_bytes()),
                (&[11, 2, 89], b"\x02\x59\x03\xe8\x05\0\0\x01\xb2601.pcm\0"),
            ]);
            let mut events = Vec::new();
            let result = fake.upload_sound(601, &pcm, "Ki🚀ck", 1, &Map::new(), |status| {
                events.push(status);
            });
            assert!(fake.wire.responses.is_empty());
            assert_eq!(
                events,
                [
                    UploadProgress::Opened,
                    UploadProgress::Writing {
                        done: 433,
                        total: 434
                    },
                    UploadProgress::Writing {
                        done: 434,
                        total: 434
                    },
                ]
            );
            if crc == 0 {
                assert!(result.unwrap_err().0.contains("checksum differs"));
            } else {
                assert_eq!(result.unwrap().name, "Ki_ck");
            }
        }
    }

    #[test]
    fn delete_requires_the_slot_to_disappear_from_the_device_directory() {
        let mut fake = session(&[
            (&[6, 2, 89], &[]),
            (&[4, 0, 0, 3, 232], b"\0\0\x02\x59\x05\0\0\0\x02Kick\0"),
            (&[4, 0, 1, 3, 232], &[0, 1]),
        ]);
        assert!(fake
            .delete_sound(601)
            .unwrap_err()
            .0
            .contains("still listed"));
        assert!(fake.wire.responses.is_empty());
    }

    #[test]
    fn file_writes_stop_if_the_device_reports_an_error_before_writing() {
        let mut fake = session(&[]);
        fake.wire.next = Some(vec![0xf0, 0, 0x20, 0x76, 0x33, 0x33, b'!', 0xf7]);
        assert!(fake
            .upload_sound(601, &[0, 0], "Kick", 1, &Map::new(), |_| {})
            .unwrap_err()
            .0
            .contains("before writing"));
    }
}
