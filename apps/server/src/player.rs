use crate::events::{lock, timestamp, Events};
use crate::midi::{Note, Sink};
use koii_notation::{timeline, EventKind, Section};
use koii_studio::LibraryError;
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

const SPIN: Duration = Duration::from_millis(2);

struct Program {
    label: String,
    notes: Vec<(Duration, Note)>,
    duration: Duration,
    looping: bool,
    info: Value,
}

struct Cycle {
    program: Arc<Program>,
    pending: Option<Program>,
    start: Instant,
    number: u64,
}

impl Cycle {
    fn left(&self) -> f64 {
        self.program
            .duration
            .saturating_sub(self.start.elapsed())
            .as_secs_f64()
    }
}

#[derive(Default)]
struct Control {
    cycle: Mutex<Option<Cycle>>,
    stopped: AtomicBool,
    woke: Condvar,
}

impl Control {
    fn wait_until(&self, target: Instant) -> bool {
        loop {
            if self.stopped.load(Ordering::Acquire) {
                return false;
            }
            let Some(left) = target.checked_duration_since(Instant::now()) else {
                return true;
            };
            if left > SPIN {
                let state = lock(&self.cycle);
                if self.stopped.load(Ordering::Acquire) {
                    return false;
                }
                // The stop signal and the timer use the same mutex, so a stop cannot be missed.
                let wait = target
                    .saturating_duration_since(Instant::now())
                    .saturating_sub(SPIN);
                let _ = self.woke.wait_timeout(state, wait);
            } else {
                std::hint::spin_loop();
            }
        }
    }
}

pub struct Player {
    control: Arc<Control>,
    worker: Option<JoinHandle<()>>,
    sink: Sink,
    events: Events,
}

impl Player {
    pub fn new(sink: Sink, events: Events) -> Self {
        Self {
            control: Arc::default(),
            worker: None,
            sink,
            events,
        }
    }

    pub fn status(&self) -> Option<String> {
        let state = lock(&self.control.cycle);
        let state = state.as_ref()?;
        let mut text = format!("'{}'", state.program.label);
        if state.program.looping {
            text.push_str(&format!(" looping (pass {})", state.number));
        } else {
            text.push_str(&format!(" ({:.1}s left)", state.left()));
        }
        if let Some(pending) = &state.pending {
            text.push_str(&format!(", then '{}'", pending.label));
        }
        Some(text)
    }

    pub fn play(
        &mut self,
        sections: &[Arc<Section>],
        channel: u8,
        looping: bool,
        now: bool,
        label: &str,
        info: Value,
    ) -> Result<String, LibraryError> {
        let (notes, duration) = timeline(sections, channel)?;
        let mut program = Program {
            label: label.to_owned(),
            notes: notes
                .into_iter()
                .map(|event| {
                    (
                        Duration::from_secs_f64(event.seconds),
                        Note {
                            channel: event.channel + 1,
                            note: event.note,
                            velocity: event.velocity,
                            on: event.kind == EventKind::NoteOn,
                        },
                    )
                })
                .collect(),
            duration: Duration::from_secs_f64(duration),
            looping,
            info,
        };
        if !now {
            let mut state = lock(&self.control.cycle);
            if let Some(cycle) = state.as_mut().filter(|cycle| cycle.program.looping) {
                let remaining = cycle.left();
                program.looping = true;
                cycle.pending = Some(program);
                self.events
                    .publish("queued", json!({"label": label, "starts_in": remaining}));
                return Ok(format!(
                    "queued '{label}' to start when the current loop of '{}' ends (in {remaining:.1}s)",
                    cycle.program.label,
                ));
            }
        }

        self.stop();
        let control = Arc::new(Control {
            cycle: Mutex::new(Some(Cycle {
                program: Arc::new(program),
                pending: None,
                start: Instant::now(),
                number: 1,
            })),
            ..Control::default()
        });
        let run_control = control.clone();
        let sink = self.sink.clone();
        let events = self.events.clone();
        self.worker = Some(
            thread::Builder::new()
                .name("koii-studio-player".to_owned())
                .spawn(move || run(&run_control, &sink, &events))
                .map_err(|error| {
                    LibraryError::Input(format!("couldn't start playback: {error}"))
                })?,
        );
        self.control = control;
        let suffix = if looping {
            " on loop".to_owned()
        } else {
            format!(" ({duration:.1}s)")
        };
        Ok(format!("playing '{label}'{suffix}"))
    }

    pub fn stop(&mut self) -> bool {
        let was_running = {
            let cycle = lock(&self.control.cycle);
            self.control.stopped.store(true, Ordering::Release);
            self.control.woke.notify_all();
            cycle.is_some()
        };
        if let Some(worker) = self.worker.take() {
            let _ = worker.join();
        }
        was_running
    }
}

impl Drop for Player {
    fn drop(&mut self) {
        self.stop();
    }
}

fn run(control: &Control, sink: &Sink, events: &Events) {
    #[cfg(target_os = "macos")]
    // SAFETY: This sets the QoS of the current playback thread and uses no pointers.
    unsafe {
        libc::pthread_set_qos_class_self_np(libc::qos_class_t::QOS_CLASS_USER_INTERACTIVE, 0);
    }

    let mut notes = BTreeMap::new();
    let mut next_start = Instant::now();
    'playback: loop {
        let program = {
            let mut state = lock(&control.cycle);
            let Some(cycle) = state.as_mut() else { break };
            if control.stopped.load(Ordering::Acquire) {
                break;
            }
            cycle.start = next_start;
            let program = cycle.program.clone();
            let started_at = timestamp() - next_start.elapsed().as_secs_f64();
            events.publish("pass", json!({
                "label": program.label, "started_at": started_at, "duration": program.duration.as_secs_f64(),
                "loop": program.looping, "number": cycle.number, "info": program.info,
            }));
            program
        };

        for &(offset, note) in &program.notes {
            if !control.wait_until(next_start + offset) {
                break 'playback;
            }
            if let Err(error) = sink.send(note) {
                eprintln!("MIDI playback: {error}");
                break 'playback;
            }
            let key = (note.channel, note.note);
            if note.on {
                notes.insert(key, note);
            } else {
                notes.remove(&key);
            }
        }
        next_start += program.duration;
        if !control.wait_until(next_start) {
            break;
        }
        let mut state = lock(&control.cycle);
        let Some(cycle) = state.as_mut() else { break };
        if let Some(next) = cycle.pending.take() {
            cycle.program = Arc::new(next);
            cycle.number = 1;
        } else if program.looping {
            cycle.number += 1;
        } else {
            break;
        }
    }

    for note in notes.into_values() {
        let _ = sink.send(note.released());
    }
    let mut cycle = lock(&control.cycle);
    *cycle = None;
    events.publish("stopped", json!({}));
}
