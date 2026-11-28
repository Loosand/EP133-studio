use super::*;
use koii_device::{DeviceError, DeviceWire, PROJECTS_NODE};
use std::time::Duration;

const SOUNDS: u16 = 1000;

#[derive(Default)]
struct FakeSound {
    name: String,
    pcm: Vec<u8>,
}

#[derive(Default)]
struct Hardware {
    sounds: BTreeMap<u16, FakeSound>,
    metadata: BTreeMap<u16, Value>,
    writes: usize,
    corrupt_next_upload: bool,
}

#[derive(Clone)]
pub(crate) struct FakeDevice {
    path: PathBuf,
    inner: Arc<Mutex<Hardware>>,
}

impl FakeDevice {
    pub(crate) fn new(home: &Path) -> Self {
        let fake = Self {
            path: home.join("test-midi.lock"),
            inner: Arc::default(),
        };
        fake.set_metadata(PROJECTS_NODE, json!({"active": 3000}));
        fake
    }

    pub(crate) fn files(&self) -> DeviceFiles {
        let inner = self.inner.clone();
        DeviceFiles::with_connector(self.path.clone(), move || {
            Ok(Box::new(Wire {
                inner: inner.clone(),
                pending: None,
                write: None,
                reading: None,
            }))
        })
    }

    pub(crate) fn set_metadata(&self, node: u16, metadata: Value) {
        lock(&self.inner).metadata.insert(node, metadata);
    }

    pub(crate) fn add_sound(&self, slot: u16, name: &str, pcm: Vec<u8>) {
        let mut hardware = lock(&self.inner);
        hardware.metadata.insert(
            slot,
            json!({"crc":crc32fast::hash(&pcm),"name":name,"channels":1,"samplerate":46875}),
        );
        hardware.sounds.insert(
            slot,
            FakeSound {
                name: name.to_owned(),
                pcm,
            },
        );
    }

    pub(crate) fn complete_backup(home: &Path) {
        let folder = home.join("backups").join("fixture");
        fs::create_dir_all(&folder).unwrap();
        fs::write(folder.join("manifest.json"), br#"{"complete":true}"#).unwrap();
    }

    fn corrupt_next_upload(&self) {
        lock(&self.inner).corrupt_next_upload = true;
    }

    fn writes(&self) -> usize {
        lock(&self.inner).writes
    }
}

struct Wire {
    inner: Arc<Mutex<Hardware>>,
    pending: Option<Vec<u8>>,
    write: Option<(u16, u16, FakeSound)>,
    reading: Option<u16>,
}

fn word(bytes: &[u8]) -> u16 {
    u16::from_be_bytes(bytes[..2].try_into().unwrap())
}

fn unpack(bytes: &[u8]) -> Vec<u8> {
    bytes
        .chunks(8)
        .flat_map(|chunk| {
            chunk[1..]
                .iter()
                .enumerate()
                .map(|(i, byte)| byte | ((chunk[0] >> i & 1) << 7))
        })
        .collect()
}

fn nul_terminated(data: &[u8]) -> &str {
    std::str::from_utf8(data.strip_suffix(&[0]).unwrap()).unwrap()
}

fn sound_data(sound: &FakeSound, response: &mut Vec<u8>) {
    response.push(5);
    response.extend_from_slice(&(sound.pcm.len() as u32).to_be_bytes());
    response.extend_from_slice(sound.name.as_bytes());
    response.push(0);
}

impl DeviceWire for Wire {
    fn send(&mut self, frame: &[u8]) -> Result<(), DeviceError> {
        assert_eq!(&frame[..6], &[0xf0, 0, 0x20, 0x76, 0x33, 0x40]);
        assert_eq!(frame.last(), Some(&0xf7));
        let request = unpack(&frame[9..frame.len() - 1]);
        let hardware = &mut *lock(&self.inner);
        let mut response = Vec::new();
        let mut status = 0;
        match request.as_slice() {
            [1, 1, 0, 0x40, 0, 0] => response.extend_from_slice(&[0, 0, 0, 2, 0]),
            [2, 0, 5, slot @ ..] => {
                let node = word(slot);
                assert_eq!(word(&slot[2..]), SOUNDS);
                let name = nul_terminated(&slot[8..]).to_owned();
                self.write = Some((
                    node,
                    0,
                    FakeSound {
                        name,
                        pcm: Vec::new(),
                    },
                ));
                hardware.writes += 1;
                response.extend_from_slice(&node.to_be_bytes());
            }
            [2, 1, high, low] => {
                let (slot, page, mut sound) = self.write.take().expect("opened sound");
                assert_eq!(page, u16::from_be_bytes([*high, *low]));
                if hardware.corrupt_next_upload {
                    hardware.corrupt_next_upload = false;
                    sound.pcm[0] ^= 1;
                }
                hardware.metadata.entry(slot).or_insert_with(|| json!({}))["crc"] =
                    json!(crc32fast::hash(&sound.pcm));
                hardware.sounds.insert(slot, sound);
            }
            [2, 1, high, low, payload @ ..] => {
                let (_, page, sound) = self.write.as_mut().expect("opened sound");
                assert_eq!(*page, u16::from_be_bytes([*high, *low]));
                sound.pcm.extend_from_slice(payload);
                *page += 1;
            }
            [3, 0, hi, lo, 0, 0, 0, 0] => {
                let node = u16::from_be_bytes([*hi, *lo]);
                self.reading = Some(node);
                if let Some(sound) = hardware.sounds.get(&node) {
                    response.extend_from_slice(&node.to_be_bytes());
                    sound_data(sound, &mut response);
                } else {
                    status = 1;
                }
            }
            [3, 1, hi, lo] => {
                let page = usize::from(u16::from_be_bytes([*hi, *lo]));
                response.extend_from_slice(&[*hi, *lo]);
                let sound = &hardware.sounds[&self.reading.expect("opened sound")];
                if let Some(pcm) = sound.pcm.chunks(433).nth(page) {
                    response.extend_from_slice(pcm);
                }
            }
            [4, page_high, page_low, node_high, node_low] => {
                response.extend_from_slice(&[*page_high, *page_low]);
                if u16::from_be_bytes([*node_high, *node_low]) == SOUNDS {
                    let page = usize::from(u16::from_be_bytes([*page_high, *page_low]));
                    for (node, sound) in hardware.sounds.iter().skip(page * 8).take(8) {
                        response.extend_from_slice(&node.to_be_bytes());
                        sound_data(sound, &mut response);
                    }
                }
            }
            [6, hi, lo] => {
                let slot = u16::from_be_bytes([*hi, *lo]);
                hardware.writes += 1;
                hardware.sounds.remove(&slot);
                hardware.metadata.remove(&slot);
            }
            [7, 1, hi, lo, payload @ ..] => {
                let node = u16::from_be_bytes([*hi, *lo]);
                hardware.writes += 1;
                let metadata: Map<String, Value> =
                    serde_json::from_str(nul_terminated(payload)).unwrap();
                hardware
                    .metadata
                    .entry(node)
                    .or_insert_with(|| json!({}))
                    .as_object_mut()
                    .unwrap()
                    .extend(metadata);
            }
            [7, 2, hi, lo, page_hi, page_lo] => {
                let node = u16::from_be_bytes([*hi, *lo]);
                response.extend_from_slice(&[*page_hi, *page_lo]);
                if [*page_hi, *page_lo] == [0, 0] {
                    if let Some(metadata) = hardware.metadata.get(&node) {
                        response.extend_from_slice(&serde_json::to_vec(metadata).unwrap());
                        response.push(0);
                    }
                }
            }
            [11, hi, lo] => {
                let node = u16::from_be_bytes([*hi, *lo]);
                if let Some(sound) = hardware.sounds.get(&node) {
                    response.extend_from_slice(&node.to_be_bytes());
                    response.extend_from_slice(&SOUNDS.to_be_bytes());
                    sound_data(sound, &mut response);
                } else {
                    status = 1;
                }
            }
            _ => panic!("unexpected EP-133 request: {request:?}"),
        }
        let mut reply = frame[..9].to_vec();
        reply[6] = 0x20 | frame[6] & 0x1f;
        reply.push(status);
        for chunk in response.chunks(7) {
            reply.push(
                chunk
                    .iter()
                    .enumerate()
                    .fold(0, |bits, (i, byte)| bits | ((byte >> 7) << i)),
            );
            reply.extend(chunk.iter().map(|byte| byte & 0x7f));
        }
        reply.push(0xf7);
        self.pending = Some(reply);
        Ok(())
    }

    fn receive(&mut self, _: Duration) -> Result<Option<Vec<u8>>, DeviceError> {
        Ok(self.pending.take())
    }
}

#[tokio::test]
async fn library_edits_respect_backups_and_never_overwrite_an_occupied_slot_on_import() {
    let home = tempfile::tempdir().unwrap();
    let fake = FakeDevice::new(home.path());
    fake.add_sound(602, "existing", vec![1, 0]);
    let samples = Samples::with_device(home.path().into(), Events::new(), fake.files());
    let rename = |before| samples.rename(602, "newname".into(), before);
    assert!(rename("existing".into()).await.is_err());
    FakeDevice::complete_backup(home.path());
    assert!(rename("stale".into()).await.is_err());
    assert_eq!(rename("existing".into()).await.unwrap()["name"], "newname");
    samples
        .upload_empty(601, vec![9, 0], "Kick".into(), 1, None)
        .await
        .unwrap();
    assert!(samples
        .upload_empty(601, vec![8, 0], "Another".into(), 1, None)
        .await
        .is_err());
    let (wav, name) = samples.wav(601).await.unwrap();
    assert_eq!(name, "Kick");
    assert_eq!(&wav[wav.len() - 2..], &[9, 0]);
}

#[tokio::test]
async fn sample_directory_skips_details_except_when_checking_upload_ownership() {
    let home = tempfile::tempdir().unwrap();
    FakeDevice::complete_backup(home.path());
    let fake = FakeDevice::new(home.path());
    fake.add_sound(1, "existing", vec![1, 0]);
    let samples = Samples::with_device(home.path().into(), Events::new(), fake.files());
    samples
        .upload_empty(601, vec![9, 0], "Kick".into(), 1, None)
        .await
        .unwrap();

    let directory = samples.directory(true).await.unwrap();
    assert_eq!(
        directory["sounds"][0],
        json!({"slot": 1, "name": "existing", "bytes": 2, "ours": false})
    );
    assert_eq!(directory["sounds"][1]["ours"], true);
    assert!(samples.listing(false).await.unwrap()["sounds"][0]["seconds"].is_number());
    assert_eq!(samples.wave_preview(601).await.unwrap().0[44..], [9, 0]);
}

#[tokio::test]
async fn writes_require_a_backup_and_protect_device_owned_sounds() {
    let home = tempfile::tempdir().unwrap();
    let fake = FakeDevice::new(home.path());
    fake.add_sound(602, "existing", vec![1, 0]);
    let samples = Samples::with_device(home.path().into(), Events::new(), fake.files());
    let upload = |slot| samples.upload(slot, vec![9, 0], "Kick".to_owned(), 1, None);

    assert!(upload(601)
        .await
        .unwrap_err()
        .to_string()
        .contains("take a backup"));
    FakeDevice::complete_backup(home.path());
    let batch = samples.claim_batch("a kit push").unwrap();
    assert!(upload(601)
        .await
        .unwrap_err()
        .to_string()
        .contains("a kit push"));
    assert!(!batch.delete_upload_if_ours(602).await.unwrap());
    assert_eq!(fake.writes(), 0);
    drop(batch);

    assert!(upload(602)
        .await
        .unwrap_err()
        .to_string()
        .contains("didn't put there"));
    assert!(samples
        .delete_upload(602)
        .await
        .unwrap_err()
        .to_string()
        .contains("only deletes its own"));
    assert!(samples
        .change_instrument(602, json!({"amplitude":75}))
        .await
        .unwrap_err()
        .to_string()
        .contains("only changes its own"));
    assert_eq!(fake.writes(), 0);
    assert_eq!(upload(601).await.unwrap()["replaced"], false);
    assert_eq!(
        samples.listing(true).await.unwrap()["sounds"][0]["ours"],
        true
    );
    assert_eq!(upload(601).await.unwrap()["replaced"], true);
    assert_eq!(
        samples
            .change_instrument(601, json!({"amplitude":75}))
            .await
            .unwrap()["sound.amplitude"],
        75
    );
    samples.delete_upload(601).await.unwrap();
    assert_eq!(samples.listing(true).await.unwrap()["occupied"], 1);
    assert!(samples.0.uploads().unwrap().is_empty());
}

#[tokio::test]
async fn damaged_upload_remains_retryable_after_reopening_the_registry() {
    let home = tempfile::tempdir().unwrap();
    let fake = FakeDevice::new(home.path());
    FakeDevice::complete_backup(home.path());
    let samples = || Samples::with_device(home.path().into(), Events::new(), fake.files());
    fake.corrupt_next_upload();
    let failed = samples()
        .upload(601, vec![9, 0], "Kick".to_owned(), 1, None)
        .await
        .unwrap_err();
    assert!(failed.to_string().contains("checksum differs"));
    let resumed = samples();
    assert_eq!(resumed.0.uploads().unwrap()[&601]["unfinished"], true);
    assert_eq!(
        resumed
            .upload(601, vec![9, 0], "Kick".to_owned(), 1, None)
            .await
            .unwrap()["replaced"],
        true
    );
    assert!(resumed.0.uploads().unwrap()[&601]
        .get("unfinished")
        .is_none());
}
