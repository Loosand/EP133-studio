use super::*;
use crate::samples::tests::FakeDevice;
use crate::sources::Sources;
use crate::studio::Studio;
use koii_device::pcm_to_wav;
use koii_studio::{DesignStore, Library};
use std::time::Duration;

struct Fixture {
    home: tempfile::TempDir,
    device: FakeDevice,
    samples: Samples,
    pads: Pads,
    packs: Packs,
    uploads: Uploads,
}

impl Fixture {
    fn new() -> Self {
        let home = tempfile::tempdir().unwrap();
        let path = home.path();
        let device = FakeDevice::new(path);
        FakeDevice::complete_backup(path);
        let events = Events::new();
        let samples = Samples::with_device(path.to_owned(), events.clone(), device.files());
        let pads = Pads::with_device(
            path.to_owned(),
            events.clone(),
            samples.clone(),
            device.files(),
        );
        let uploads = Uploads::new(path, events.clone(), Sources::new(path), samples.clone());
        let packs = Packs::new(path, events, samples.clone(), pads.clone(), uploads.clone());
        Self {
            home,
            device,
            samples,
            pads,
            packs,
            uploads,
        }
    }
}

async fn finished(status: impl Fn() -> Value) -> Value {
    tokio::time::timeout(Duration::from_secs(5), async {
        loop {
            let current = status();
            if current["running"] == false {
                assert!(current["error"].is_null(), "{current}");
                return current;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
    })
    .await
    .expect("device job finished")
}

#[tokio::test]
async fn pack_installs_and_removes_only_owned_samples() {
    let fixture = Fixture::new();
    let home = fixture.home.path();
    let folder = home.join("packs/fixture");
    fs::create_dir_all(&folder).unwrap();
    let pcm = [20, 0, 40, 0, 0, 0, 200, 255].repeat(300);
    let wav = pcm_to_wav(&pcm, DEVICE_RATE, 1).unwrap();
    fs::write(folder.join("beat.wav"), wav).unwrap();
    fs::write(
        folder.join("pack.json"),
        json!({
            "format": 1, "name": "fixture", "title": "Test pack",
            "samples": [
                {"id": "beat", "name": "Beat", "file": "beat.wav"},
                {"id": "snap", "name": "Snap", "file": "beat.wav"}
            ],
            "pads": {"A1": {"sample": "beat", "level": 70}},
            "patterns": {"Verse": "@bpm 120\nkick: x..."},
            "songs": {"fixture-beat": "verse"}
        })
        .to_string(),
    )
    .unwrap();
    let before = fixture.packs.listing().await.unwrap();
    assert_eq!(before[0]["bytes"], pcm.len() as u64 * 2);
    assert!(before[0]["installed"].is_null());

    let studio = Studio::new(Library::open(home).unwrap());
    let started = fixture
        .packs
        .start_install("fixture", 1, studio)
        .await
        .unwrap();
    assert_eq!(started["stage"], "starting");
    assert_eq!(finished(|| fixture.packs.status()).await["stage"], "done");
    let saved = fixture.packs.listing().await.unwrap();
    assert_eq!(
        saved[0]["installed"],
        json!({"project": 1, "slots": [600, 601]})
    );
    let pad = fixture.pads.get(None, Some("A1".to_owned())).await.unwrap();
    assert_eq!(pad["pads"][0]["sound"], 600);
    assert_eq!(pad["pads"][0]["level"], 70);
    let wrong_project = fixture
        .pads
        .set_in_project(2, "A1".to_owned(), json!({"level": 5}))
        .await
        .unwrap_err();
    assert!(wrong_project.to_string().contains("switched to project 1"));
    assert!(!fixture
        .pads
        .clear_sample_in_project(1, "A1".to_owned(), 601)
        .await
        .unwrap());

    fixture.device.add_sound(601, "Replaced", vec![0; 48]);
    fixture.packs.start_remove("fixture").await.unwrap();
    let removed = finished(|| fixture.packs.status()).await;
    assert!(removed["message"]
        .as_str()
        .unwrap()
        .contains("1 samples deleted, 1 pads emptied"));
    let sounds = fixture.samples.listing(true).await.unwrap();
    assert!(!occupied(&sounds).contains(&600));
    assert!(occupied(&sounds).contains(&601));
    assert!(fixture.packs.listing().await.unwrap()[0]["installed"].is_null());
    assert!(Library::open(home)
        .unwrap()
        .get_song("fixture-beat")
        .is_some());
}

#[tokio::test]
async fn kit_progress_and_design_links_survive_a_new_store() {
    let fixture = Fixture::new();
    let design = json!({"name": "Kit beat", "length": 0.1, "layers": [{"engine": "analog"}]});
    let started = fixture
        .uploads
        .start_kit("fixture", Some(605), Some(&[design]))
        .await
        .unwrap();
    assert_eq!(started["total"], 1);
    let done = finished(|| fixture.uploads.status()).await;
    assert_eq!(done["done"], 1);
    assert_eq!(done["slots"][0]["slot"], 605);
    let store = DesignStore::new(fixture.home.path());
    assert_eq!(store.slots_of("Kit beat").unwrap(), [605]);
    fixture.uploads.delete(605).await.unwrap();
    assert!(store.slots_of("Kit beat").unwrap().is_empty());
}
