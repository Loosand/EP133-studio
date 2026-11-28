use crate::events::{lock, Events};
use crate::samples::{SampleBatch, Samples};
use crate::sources::Sources;
use koii_studio::{design, kit, synth, DesignStore, LibraryError};
use serde_json::{json, Value};
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

#[derive(Clone)]
pub struct Uploads(Arc<State>);

struct State {
    home: PathBuf,
    events: Events,
    sources: Sources,
    samples: Samples,
    kit: Mutex<Value>,
}

pub enum UploadInput {
    Design(Value),
    Source {
        id: String,
        playmode: String,
        root: Value,
        loop_mode: String,
    },
    Bounce(String),
}

struct Item {
    pad: String,
    name: String,
    input: UploadInput,
}

impl Uploads {
    pub fn new(home: &Path, events: Events, sources: Sources, samples: Samples) -> Self {
        Self(Arc::new(State {
            home: home.to_owned(),
            events,
            sources,
            samples,
            kit: Mutex::new(json!({"running": false})),
        }))
    }

    pub async fn send(
        &self,
        input: UploadInput,
        slot: Option<u16>,
        batch: Option<&SampleBatch>,
    ) -> Result<Value, LibraryError> {
        let sources = self.0.sources.clone();
        let prepared = tokio::task::spawn_blocking(move || match input {
            UploadInput::Design(design) => synth::prepare_design(&design, |id| sources.load(id)),
            UploadInput::Source {
                id,
                playmode,
                root,
                loop_mode,
            } => sources.prepare_upload(&id, &playmode, &root, &loop_mode, None),
            UploadInput::Bounce(id) => sources.prepare_bounce(&id),
        })
        .await
        .map_err(|error| LibraryError::Internal(format!("sound rendering failed: {error}")))??;
        let seconds = prepared.pcm.len() as f64 / (2.0 * f64::from(prepared.channels) * 46_875.0);
        if seconds > 20.0 {
            return Err(LibraryError::Input(format!(
                "the sound is {seconds:.1}s; shorten it to 20s or less"
            )));
        }
        let slot = match slot.filter(|&slot| slot != 0) {
            Some(slot) => slot,
            None => self.0.samples.suggest_slot().await?,
        };
        let name = prepared.design["name"]
            .as_str()
            .unwrap_or("koii sound")
            .to_owned();
        let settings = Some(prepared.settings.clone());
        let mut result = if let Some(batch) = batch {
            batch
                .upload(slot, prepared.pcm, name, prepared.channels, settings)
                .await?
        } else {
            self.0
                .samples
                .upload(slot, prepared.pcm, name, prepared.channels, settings)
                .await?
        };
        DesignStore::new(&self.0.home).save_uploaded(&prepared.design, slot)?;
        self.0
            .events
            .publish("designs", json!({"stage": "changed"}));
        let mut message = result["message"].as_str().unwrap_or_default().to_owned();
        for note in &prepared.notes {
            message.push_str(&format!("\n  · {note}"));
        }
        result["settings"] = prepared.settings;
        result["notes"] = json!(prepared.notes);
        result["message"] = json!(message);
        Ok(result)
    }

    pub async fn delete(&self, slot: u16) -> Result<String, LibraryError> {
        let message = self.0.samples.delete_upload(slot).await?;
        DesignStore::new(&self.0.home).unlink_slot(slot)?;
        self.0
            .events
            .publish("designs", json!({"stage": "changed"}));
        Ok(message)
    }

    pub async fn ensure_saved(&self, name: &str, batch: &SampleBatch) -> Result<u16, LibraryError> {
        let designs = DesignStore::new(&self.0.home);
        let design = designs.get(name)?;
        let current = self.0.samples.listing(true).await?;
        let slots = designs.slots_of(name)?;
        if let Some(slot) = slots.into_iter().find(|&slot| is_owned(&current, slot)) {
            return Ok(slot);
        }
        let uploaded = self
            .send(UploadInput::Design(design), None, Some(batch))
            .await?;
        uploaded["slot"]
            .as_u64()
            .and_then(|slot| u16::try_from(slot).ok())
            .ok_or_else(|| LibraryError::Internal("upload did not return a sample slot".to_owned()))
    }

    pub fn status(&self) -> Value {
        lock(&self.0.kit).clone()
    }

    pub async fn start_kit(
        &self,
        style: &str,
        first: Option<u16>,
        designs: Option<&[Value]>,
    ) -> Result<Value, LibraryError> {
        let designs = designs.filter(|designs| !designs.is_empty());
        let items = if let Some(designs) = designs {
            designs
                .iter()
                .zip(kit::KIT_PADS)
                .map(|(design, pad)| {
                    let design = design::validate(design)?;
                    Ok(Item {
                        pad: pad.to_owned(),
                        name: design["name"].as_str().unwrap_or_default().to_owned(),
                        input: UploadInput::Design(design),
                    })
                })
                .collect::<Result<Vec<_>, LibraryError>>()?
        } else {
            kit::kit(style)?
                .into_iter()
                .map(|item| Item {
                    pad: item["pad"].as_str().unwrap_or_default().to_owned(),
                    name: item["design"]["name"]
                        .as_str()
                        .unwrap_or_default()
                        .to_owned(),
                    input: UploadInput::Design(item["design"].clone()),
                })
                .collect()
        };
        self.start(style, first, items).await
    }

    pub async fn start_slices(
        &self,
        ids: &[String],
        first: Option<u16>,
    ) -> Result<Value, LibraryError> {
        let sources = self.0.sources.clone();
        let ids = ids
            .iter()
            .take(kit::KIT_PADS.len())
            .cloned()
            .collect::<Vec<_>>();
        let items = tokio::task::spawn_blocking(move || {
            ids.into_iter()
                .zip(kit::KIT_PADS)
                .map(|(id, pad)| {
                    let info = sources.info(&id)?;
                    Ok(Item {
                        pad: pad.to_owned(),
                        name: info["name"].as_str().unwrap_or_default().to_owned(),
                        input: UploadInput::Source {
                            id,
                            playmode: "oneshot".to_owned(),
                            root: json!("none"),
                            loop_mode: "off".to_owned(),
                        },
                    })
                })
                .collect::<Result<Vec<_>, LibraryError>>()
        })
        .await
        .map_err(|error| {
            LibraryError::Internal(format!("reading source slices failed: {error}"))
        })??;
        self.start("slices", first, items).await
    }

    async fn start(
        &self,
        style: &str,
        first: Option<u16>,
        items: Vec<Item>,
    ) -> Result<Value, LibraryError> {
        let batch = self
            .0
            .samples
            .claim_batch(format!("the {style} kit upload"))?;
        let count = items.len() as u16;
        let first = match first.filter(|&slot| slot != 0) {
            Some(slot) => slot,
            None => {
                let current = self.0.samples.listing(true).await?;
                let used = occupied(&current);
                (600..=999)
                    .chain(1..600)
                    .find(|first| {
                        let end = *first + count;
                        end <= 1000 && (*first..end).all(|slot| !used.contains(&slot))
                    })
                    .ok_or_else(|| {
                        LibraryError::Input(format!(
                            "there aren't {count} empty slots in a row on the device"
                        ))
                    })?
            }
        };
        if count == 0 || first.saturating_add(count - 1) > 999 {
            return Err(LibraryError::Input(
                "the kit must fit in sample slots 1–999".to_owned(),
            ));
        }
        let last = first + count - 1;
        let mut message = format!(
            "uploading the {style} kit to slots {first}–{last}. Then put them on pads (press SOUND, hold a pad, use − / + to reach the slot):"
        );
        for (offset, item) in items.iter().enumerate() {
            message.push_str(&format!(
                "\n  {:<7} → {}  {}",
                item.pad,
                first as usize + offset,
                item.name
            ));
        }
        let state = json!({"style": style, "first": first, "total": count, "done": 0, "slots": [], "error": null});
        {
            let mut status = lock(&self.0.kit);
            *status = state.clone();
            status["running"] = json!(true);
        }
        let mut response = state;
        response["message"] = json!(message);
        let uploads = self.clone();
        let style = style.to_owned();
        tokio::spawn(async move {
            uploads.run_kit(style, first, items, batch).await;
        });
        Ok(response)
    }

    async fn run_kit(&self, style: String, first: u16, items: Vec<Item>, batch: SampleBatch) {
        let total = items.len();
        self.0.events.publish(
            "kit",
            json!({"stage": "start", "style": style, "first": first, "total": total}),
        );
        for (offset, item) in items.into_iter().enumerate() {
            let slot = first + offset as u16;
            if let Err(error) = self.send(item.input, Some(slot), Some(&batch)).await {
                let mut state = lock(&self.0.kit);
                drop(batch);
                state["error"] = json!(format!("slot {slot}: {error}"));
                state["running"] = json!(false);
                self.0.events.publish(
                    "kit",
                    json!({"stage": "error", "slot": slot, "message": error.to_string()}),
                );
                return;
            }
            let done = offset + 1;
            let mut state = lock(&self.0.kit);
            state["done"] = json!(done);
            if let Some(slots) = state["slots"].as_array_mut() {
                slots.push(json!({"slot": slot, "pad": item.pad, "name": item.name}));
            }
            self.0.events.publish("kit", json!({
                "stage": "progress", "slot": slot, "pad": item.pad, "done": done, "total": total,
            }));
        }
        let mut state = lock(&self.0.kit);
        drop(batch);
        state["running"] = json!(false);
        self.0.events.publish(
            "kit",
            json!({"stage": "done", "style": style, "first": first, "total": total}),
        );
    }
}

pub(crate) fn occupied(listing: &Value) -> BTreeSet<u16> {
    listing["sounds"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|sound| {
            sound["slot"]
                .as_u64()
                .and_then(|slot| u16::try_from(slot).ok())
        })
        .collect()
}

pub(crate) fn is_owned(listing: &Value, slot: u16) -> bool {
    listing["sounds"]
        .as_array()
        .into_iter()
        .flatten()
        .any(|sound| sound["slot"] == slot && sound["ours"] == true)
}
