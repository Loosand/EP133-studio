use midir::{Ignore, MidiInput, MidiInputConnection, MidiOutput, MidiOutputConnection};
use serde_json::{json, Value};
use std::fmt;
use std::fs::{File, OpenOptions, TryLockError};
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread;
use std::time::{Duration, Instant};

const MANUFACTURER: [u8; 3] = [0x00, 0x20, 0x76];
const SOUNDS_NODE: u16 = 1000;
const PROJECTS_NODE: u16 = 2000;
const TIMEOUT: Duration = Duration::from_secs(3);
const DEBUG_GRACE: Duration = Duration::from_millis(2500);
const PAGE_PAUSE: Duration = Duration::from_millis(6);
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

trait Wire {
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

impl Wire for MidiWire {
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

struct Session<T> {
    wire: T,
    next: u16,
    pause: Duration,
}

impl<T: Wire> Session<T> {
    fn request(&mut self, payload: &[u8]) -> Result<Vec<u8>, DeviceError> {
        let id = self.next & 0xfff;
        self.next = self.next.wrapping_add(1);
        self.wire.send(&build_request(id, payload))?;

        let deadline = Instant::now() + TIMEOUT;
        while let Some(left) = deadline.checked_duration_since(Instant::now()) {
            let Some(frame) = self.wire.receive(left)? else {
                break;
            };
            if let Some((status, data)) = match_response(&frame, id)? {
                if status == 0 {
                    return Ok(data);
                }
                let reason = String::from_utf8_lossy(&data);
                let reason = reason.trim_matches(['\0', ' ']);
                let reason = if reason.is_empty() {
                    format!("status {status}")
                } else {
                    reason.to_owned()
                };
                return Err(error(format!("the EP-133 refused the request: {reason}")));
            }
        }
        let grace = Instant::now() + DEBUG_GRACE;
        while let Some(left) = grace.checked_duration_since(Instant::now()) {
            let Some(frame) = self.wire.receive(left)? else {
                break;
            };
            match_response(&frame, id)?;
        }
        Err(error("the EP-133 didn't answer. Is TE's EP Sample Tool open? If so, close it; otherwise switch the device off and on again"))
    }

    fn init(&mut self) -> Result<(), DeviceError> {
        self.request(&[0x01, 0x01, 0x00, 0x40, 0x00, 0x00])
            .map(|_| ())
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

    fn metadata(&mut self, node: u16) -> Result<Value, DeviceError> {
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

    fn read(&mut self, node: u16) -> Result<(Vec<u8>, Node), DeviceError> {
        let [n1, n0] = node.to_be_bytes();
        let reply = self.request(&[0x03, 0x00, n1, n0, 0, 0, 0, 0])?;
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
            let reply = self.request(&[0x03, 0x01, p1, p0])?;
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

#[derive(Clone)]
pub struct DeviceFiles {
    lock_path: PathBuf,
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
        }
    }
}

impl DeviceFiles {
    fn session<T>(
        &self,
        owner: &str,
        action: impl FnOnce(&mut Session<MidiWire>) -> Result<T, DeviceError>,
    ) -> Result<T, DeviceError> {
        let _guard = device_lock(&self.lock_path, owner)?;
        let mut session = Session {
            wire: MidiWire::open()?,
            next: 0x300,
            pause: PAGE_PAUSE,
        };
        session.init()?;
        action(&mut session)
    }

    pub fn list_sounds(&self, metadata: bool) -> Result<Vec<Sound>, DeviceError> {
        self.session("list_sounds", |session| {
            let mut sounds = Vec::new();
            for node in session
                .list(SOUNDS_NODE)?
                .into_iter()
                .filter(|node| (1..=999).contains(&node.id))
            {
                let data = if metadata {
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
        check_slot(slot)?;
        self.session("read_sound", |session| {
            let metadata = session.metadata(slot)?;
            let (pcm, node) = session.read(slot)?;
            let sound = Sound::from_node(node, metadata);
            sound.verify(&pcm)?;
            Ok((pcm, sound))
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

    impl Wire for FakeWire {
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
}
