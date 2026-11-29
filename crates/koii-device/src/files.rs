use crate::protocol::{
    DeviceError, Directory, FileRead, INIT_REQUEST, MetadataRead, Node, PROJECTS_NODE, Protocol,
    SOUNDS_NODE, Sound, SoundUpload, TIMEOUT, UploadDelay, UploadUpdate, WRITE_PREFLIGHT,
    check_preflight, check_slot, chunk_size, error, metadata_write, parse_stat, response_payload,
    stat_request,
};
use midir::{Ignore, MidiInput, MidiInputConnection, MidiOutput, MidiOutputConnection};
use serde_json::{Map, Value, json};
use std::fs::{File, OpenOptions, TryLockError};
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread;
use std::time::{Duration, Instant};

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
    protocol: Protocol,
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
        response_payload(status, data)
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
        let (mut request, frame) = self.protocol.request(payload);
        self.wire.send(&frame)?;
        let mut wait = timeout;
        loop {
            let deadline = Instant::now() + wait;
            while let Some(frame) = self.receive_until(deadline, current)? {
                if let Some(reply) = request.receive(&frame)? {
                    return Ok(reply);
                }
            }
            wait = request.on_timeout()?;
        }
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
        self.request(&INIT_REQUEST).map(|reply| chunk_size(&reply))
    }

    fn list(&mut self, node: u16) -> Result<Vec<Node>, DeviceError> {
        let mut directory = Directory::new(node);
        loop {
            let reply = self.request(&directory.request())?;
            if let Some(entries) = directory.receive_page(&reply)? {
                return Ok(entries);
            }
        }
    }

    pub fn metadata(&mut self, node: u16) -> Result<Value, DeviceError> {
        let mut read = MetadataRead::new(node);
        loop {
            let reply = self.request(&read.request())?;
            if let Some(metadata) = read.receive_page(&reply)? {
                return Ok(metadata);
            }
        }
    }

    /// A missing node is a clean device rejection, distinct from transport trouble.
    pub fn try_stat(&mut self, node: u16) -> Result<Option<Node>, DeviceError> {
        let (status, reply) = self.request_for(&stat_request(node), TIMEOUT)?;
        if status != 0 {
            return Ok(None);
        }
        parse_stat(node, &reply).map(Some)
    }

    fn stat(&mut self, node: u16) -> Result<Node, DeviceError> {
        parse_stat(node, &self.request(&stat_request(node))?)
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
            check_preflight(&frame)?;
            let Some(time_left) = deadline.checked_duration_since(Instant::now()) else {
                break;
            };
            remaining = time_left;
        }
        Ok(())
    }

    pub fn set_metadata(
        &mut self,
        node: u16,
        values: &Map<String, Value>,
    ) -> Result<(), DeviceError> {
        self.request(&metadata_write(node, values)?).map(|_| ())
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
        let mut upload = SoundUpload::new(slot, pcm, name, channels, settings)?;
        self.preflight()?;
        loop {
            let request = upload.request()?;
            match request.delay {
                UploadDelay::None => {}
                UploadDelay::Page => thread::sleep(self.pause),
                UploadDelay::Commit => thread::sleep(self.settle),
            }
            let reply = self.command(&request.payload, request.timeout)?;
            match upload.receive(&reply)? {
                UploadUpdate::Continue => {}
                UploadUpdate::Opened => progress(UploadProgress::Opened),
                UploadUpdate::Writing { done, total } => {
                    progress(UploadProgress::Writing { done, total })
                }
                UploadUpdate::Complete(sound) => return Ok(sound),
            }
        }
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
        let mut read = FileRead::new(node, usize::MAX);
        loop {
            let reply = self.command_while(&read.request()?, TIMEOUT, current)?;
            let is_page = read.reading_pages();
            let result = read.receive(&reply)?;
            if is_page {
                thread::sleep(self.pause);
            }
            if let Some(result) = result {
                return Ok(result);
            }
        }
    }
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
            protocol: Protocol::default(),
            pause: duration(UploadDelay::Page.duration()),
            preflight: duration(WRITE_PREFLIGHT),
            settle: duration(UploadDelay::Commit.duration()),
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::protocol::{build_request, pack7};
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
            protocol: Protocol::default(),
            pause: Duration::ZERO,
            preflight: Duration::ZERO,
            settle: Duration::ZERO,
        }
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
        assert!(
            Sound::from_node(info, json!({"crc": 0}))
                .verify(&pcm)
                .is_err()
        );
    }

    #[test]
    fn a_short_page_is_reported_instead_of_reading_past_the_end() {
        let mut fake = session(&[
            (&[3, 0, 0, 7, 0, 0, 0, 0], &[0, 7, 5, 0, 0, 0, 3, b'k', 0]),
            (&[3, 1, 0, 0], &[0, 0]),
        ]);
        assert!(
            fake.read(7)
                .unwrap_err()
                .0
                .contains("ended after 0 of the 3 bytes")
        );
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
        assert!(
            fake.delete_sound(601)
                .unwrap_err()
                .0
                .contains("still listed")
        );
        assert!(fake.wire.responses.is_empty());
    }

    #[test]
    fn file_writes_stop_if_the_device_reports_an_error_before_writing() {
        let mut fake = session(&[]);
        fake.wire.next = Some(vec![0xf0, 0, 0x20, 0x76, 0x33, 0x33, b'!', 0xf7]);
        assert!(
            fake.upload_sound(601, &[0, 0], "Kick", 1, &Map::new(), |_| {})
                .unwrap_err()
                .0
                .contains("before writing")
        );
    }
}
