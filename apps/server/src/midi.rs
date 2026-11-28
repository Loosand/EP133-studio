use crate::events::{lock, Events};
use koii_studio::LibraryError;
use midir::{
    Ignore, MidiInput, MidiInputConnection, MidiOutput, MidiOutputConnection, MidiOutputPort,
};
use serde_json::{json, Value};
use std::collections::{BTreeMap, VecDeque};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const SIMULATOR: &str = "simulator";
const SIMULATOR_NAME: &str = "Browser simulator";
const PORT_HINTS: &[&str] = &[
    "ep-133", "ep133", "k.o", "ko ii", "ko-ii", "koii", "teenage",
];

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Note {
    pub channel: u8,
    pub note: u8,
    pub velocity: u8,
    pub on: bool,
}

impl Note {
    pub fn released(self) -> Self {
        Self {
            on: false,
            velocity: 0,
            ..self
        }
    }

    fn bytes(self) -> [u8; 3] {
        let status = if self.on { 0x90 } else { 0x80 };
        [status | (self.channel - 1), self.note, self.velocity]
    }

    fn value(self) -> Value {
        json!({"channel": self.channel, "note": self.note, "velocity": self.velocity, "on": self.on})
    }

    fn from_bytes(bytes: &[u8]) -> Option<Self> {
        let &[status, note, velocity] = bytes else {
            return None;
        };
        let command = status & 0xf0;
        matches!(command, 0x80 | 0x90).then_some(Self {
            channel: (status & 0x0f) + 1,
            note,
            velocity,
            on: command == 0x90 && velocity > 0,
        })
    }
}

#[derive(Default)]
struct Output {
    port: Option<MidiOutputConnection>,
    auditions: BTreeMap<u64, Vec<Note>>,
    next: u64,
}

#[derive(Clone)]
pub struct Sink {
    output: Arc<Mutex<Output>>,
    events: Events,
}

impl Sink {
    fn new(events: Events) -> Self {
        Self {
            output: Arc::default(),
            events,
        }
    }

    fn emit(&self, output: &mut Output, note: Note) -> Result<(), String> {
        if let Some(port) = output.port.as_mut() {
            port.send(&note.bytes())
                .map_err(|error| error.to_string())?;
        }
        self.events.publish("note", note.value());
        Ok(())
    }

    pub fn send(&self, note: Note) -> Result<(), String> {
        self.emit(&mut lock(&self.output), note)
    }

    fn audition(&self, notes: Vec<Note>) -> Result<(), String> {
        let id = {
            let mut output = lock(&self.output);
            let mut sent: Vec<Note> = Vec::with_capacity(notes.len());
            for note in notes {
                if let Err(error) = self.emit(&mut output, note) {
                    for note in sent {
                        let _ = self.emit(&mut output, note.released());
                    }
                    return Err(error);
                }
                sent.push(note);
            }
            let id = output.next;
            output.next = output.next.wrapping_add(1);
            output.auditions.insert(id, sent);
            id
        };
        let sink = self.clone();
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(500)).await;
            let mut output = lock(&sink.output);
            if let Some(notes) = output.auditions.remove(&id) {
                for note in notes {
                    let _ = sink.emit(&mut output, note.released());
                }
            }
        });
        Ok(())
    }

    fn close(&self) {
        let mut output = lock(&self.output);
        for note in std::mem::take(&mut output.auditions)
            .into_values()
            .flatten()
        {
            let _ = self.emit(&mut output, note.released());
        }
        output.port = None;
    }
}

pub struct Midi {
    sink: Sink,
    name: Option<String>,
    channel: u8,
    simulated: bool,
    input: Option<MidiInputConnection<()>>,
}

impl Midi {
    pub fn new(events: Events) -> Self {
        Self {
            sink: Sink::new(events),
            name: None,
            channel: 1,
            simulated: false,
            input: None,
        }
    }

    pub fn sink(&self) -> Sink {
        self.sink.clone()
    }

    pub fn channel(&self) -> u8 {
        self.channel
    }

    pub fn status(&self) -> String {
        self.name.as_ref().map_or_else(
            || "not connected".to_owned(),
            |name| format!("{name} (channel {})", self.channel),
        )
    }

    pub fn state(&self) -> Value {
        json!({
            "connected": self.name.is_some(), "port": self.name, "channel": self.channel,
            "simulated": self.simulated, "listening": self.input.is_some(),
        })
    }

    pub fn require_connected(&self) -> Result<(), LibraryError> {
        self.name.as_ref().map(|_| ()).ok_or_else(|| LibraryError::Input(
            "not connected to a MIDI device. Call connect() first (list_midi_ports() shows what's available)".to_owned(),
        ))
    }

    pub fn audition(&self, notes: Vec<Note>) -> Result<(), LibraryError> {
        self.sink.audition(notes).map_err(LibraryError::Input)
    }

    pub fn connect(
        &mut self,
        port: Option<&str>,
        channel: u8,
        stop_playback: impl FnOnce(),
    ) -> Result<String, LibraryError> {
        if !(1..=16).contains(&channel) {
            return Err(LibraryError::Input("channel must be 1-16".to_owned()));
        }
        if port.is_some_and(|port| port.eq_ignore_ascii_case(SIMULATOR)) {
            stop_playback();
            self.disconnect();
            self.name = Some(SIMULATOR_NAME.to_owned());
            self.simulated = true;
            self.channel = channel;
            self.sink.events.publish("connection", self.state());
            return Ok(
                "connected to the browser simulator; open the visualiser to hear it".to_owned(),
            );
        }

        let (output, ports) = outputs()?;
        let name = select_port(port, &ports)?;
        let selected = ports
            .iter()
            .find(|(label, _)| label == name)
            .map(|(_, port)| port)
            .ok_or_else(|| LibraryError::Input(format!("MIDI port '{name}' disappeared")))?;
        stop_playback();
        self.disconnect();
        let connection = output
            .connect(selected, "koii studio output")
            .map_err(|error| {
                LibraryError::Input(format!("couldn't open MIDI output '{name}': {error}"))
            })?;
        lock(&self.sink.output).port = Some(connection);
        self.channel = channel;
        self.name = Some(name.to_owned());
        self.input = listen(name, self.sink.events.clone());
        self.sink.events.publish("connection", self.state());
        Ok(format!(
            "connected to '{name}', sending pad hits on MIDI channel {channel}"
        ))
    }

    pub fn disconnect(&mut self) -> String {
        self.input = None;
        self.sink.close();
        let Some(name) = self.name.take() else {
            return "not connected".to_owned();
        };
        self.simulated = false;
        self.sink.events.publish("connection", self.state());
        format!("disconnected from '{name}'")
    }
}

pub fn list_ports() -> Result<Vec<String>, LibraryError> {
    Ok(outputs()?.1.into_iter().map(|(name, _)| name).collect())
}

fn outputs() -> Result<(MidiOutput, Vec<(String, MidiOutputPort)>), LibraryError> {
    let output = MidiOutput::new("koii studio").map_err(|error| {
        LibraryError::Input(format!(
            "couldn't query MIDI ports ({error}). Is the system MIDI service available?"
        ))
    })?;
    let ports = output
        .ports()
        .into_iter()
        .filter_map(|port| output.port_name(&port).ok().map(|name| (name, port)))
        .collect();
    Ok((output, ports))
}

fn select_port<'a>(
    wanted: Option<&str>,
    ports: &'a [(String, MidiOutputPort)],
) -> Result<&'a str, LibraryError> {
    if ports.is_empty() {
        return Err(LibraryError::Input(
            "no MIDI outputs found. Is the EP-133 plugged in over USB and switched on? \
             macOS only shows a running program devices that were there when it started, \
             so if you plugged it in since, restart koii studio"
                .to_owned(),
        ));
    }
    let names = || ports.iter().map(|(name, _)| name.as_str());
    if let Some(wanted) = wanted.filter(|name| !name.is_empty()) {
        let lower = wanted.to_lowercase();
        return names()
            .find(|&name| name == wanted)
            .or_else(|| names().find(|name| name.to_lowercase().contains(&lower)))
            .ok_or_else(|| {
                LibraryError::Input(format!(
                    "no MIDI output matching '{wanted}'. Available: {}",
                    names().collect::<Vec<_>>().join(", "),
                ))
            });
    }
    names()
        .find(|name| {
            let lower = name.to_lowercase();
            PORT_HINTS.iter().any(|hint| lower.contains(hint))
        })
        .ok_or_else(|| {
            LibraryError::Input(format!(
                "couldn't spot the EP-133. Pick one with connect(port=...): {}",
                names().collect::<Vec<_>>().join(", "),
            ))
        })
}

const PPQN: f64 = 24.0;
const CLOCK_WINDOW: usize = 25;
const MIN_CLOCK_SAMPLES: usize = 13;
const CLOCK_GAP_RESET_US: u64 = 500_000;
const CLOCK_EMIT_INTERVAL_US: u64 = 250_000;

#[derive(Default)]
struct ClockTracker {
    playing: bool,
    ticks: VecDeque<u64>,
    last_bpm: Option<f64>,
    last_emit_us: u64,
}

impl ClockTracker {
    fn handle(&mut self, now_us: u64, status: u8) -> Option<Value> {
        match status {
            0xfa | 0xfb => {
                self.playing = true;
                self.ticks.clear();
                self.last_bpm = None;
                self.last_emit_us = now_us;
                Some(json!({"playing": true, "bpm": Value::Null}))
            }
            0xfc => {
                self.playing = false;
                self.ticks.clear();
                self.last_bpm = None;
                self.last_emit_us = now_us;
                Some(json!({"playing": false, "bpm": Value::Null}))
            }
            0xf8 => {
                if self
                    .ticks
                    .back()
                    .is_some_and(|&prev| now_us.saturating_sub(prev) > CLOCK_GAP_RESET_US)
                {
                    self.ticks.clear();
                }
                self.ticks.push_back(now_us);
                while self.ticks.len() > CLOCK_WINDOW {
                    self.ticks.pop_front();
                }
                if self.ticks.len() < MIN_CLOCK_SAMPLES {
                    return None;
                }
                let span_us = now_us.saturating_sub(self.ticks[0]);
                if span_us == 0 {
                    return None;
                }
                let intervals = (self.ticks.len() - 1) as f64;
                let raw_bpm = (intervals * 60_000_000.0) / (PPQN * span_us as f64);
                if !(20.0..=300.0).contains(&raw_bpm) {
                    return None;
                }
                let bpm = (raw_bpm * 10.0).round() / 10.0;
                let changed = self
                    .last_bpm
                    .is_none_or(|prev| (prev - bpm).abs() >= 0.4);
                let interval_elapsed = self.last_bpm.is_none()
                    || now_us.saturating_sub(self.last_emit_us) >= CLOCK_EMIT_INTERVAL_US;
                if changed && interval_elapsed {
                    self.last_bpm = Some(bpm);
                    self.last_emit_us = now_us;
                    Some(json!({"playing": self.playing, "bpm": bpm}))
                } else {
                    None
                }
            }
            _ => None,
        }
    }
}

fn listen(name: &str, events: Events) -> Option<MidiInputConnection<()>> {
    let mut input = MidiInput::new("koii studio").ok()?;
    // Keep note feedback, MIDI clock/transport, and live metadata. File replies use a separate connection.
    input.ignore(Ignore::ActiveSense);
    let ep133 = name.to_ascii_lowercase().contains("ep-133");
    let port = input
        .ports()
        .into_iter()
        .find(|port| input.port_name(port).is_ok_and(|label| label == name))?;
    let started = Instant::now();
    let mut clock = ClockTracker::default();
    input
        .connect(
            &port,
            "koii studio input",
            move |_, bytes, _| {
                if bytes.len() == 1 && matches!(bytes[0], 0xf8 | 0xfa | 0xfb | 0xfc) {
                    let now_us = started.elapsed().as_micros() as u64;
                    if let Some(data) = clock.handle(now_us, bytes[0]) {
                        events.publish("device_transport", data);
                    }
                } else if let Some(note) = Note::from_bytes(bytes) {
                    events.publish("device_note", note.value());
                } else if ep133 {
                    if let Some((kind, data)) = koii_device::metadata_event(bytes)
                        .and_then(|(node, fields)| crate::pads::device_metadata(node, &fields))
                    {
                        events.publish(kind, data);
                    }
                }
            },
            (),
        )
        .ok()
}

#[cfg(test)]
mod tests {
    use super::{ClockTracker, Note};
    use serde_json::{json, Value};

    #[test]
    fn routing_preserves_midi_channel_and_zero_velocity_note_off() {
        let on = Note::from_bytes(&[0x94, 36, 100]).unwrap();
        assert_eq!(on.channel, 5);
        assert_eq!(on.bytes(), [0x94, 36, 100]);
        assert_eq!(on.released().bytes(), [0x84, 36, 0]);
        assert!(!Note::from_bytes(&[0x94, 36, 0]).unwrap().on);
        assert!(Note::from_bytes(&[0xf8]).is_none());
    }

    #[test]
    fn clock_tracker_measures_bpm_and_transport_start_stop() {
        let mut tracker = ClockTracker::default();
        assert_eq!(
            tracker.handle(0, 0xfa),
            Some(json!({"playing": true, "bpm": Value::Null}))
        );

        let step_93 = 60_000_000 / (93 * 24);
        let mut t = 0_u64;
        let mut seen = None;
        for _ in 0..25 {
            t += step_93;
            if let Some(ev) = tracker.handle(t, 0xf8) {
                seen = Some(ev);
            }
        }
        let ev = seen.expect("should emit BPM after enough ticks");
        assert_eq!(ev["playing"], json!(true));
        let bpm = ev["bpm"].as_f64().unwrap();
        assert!((92.5..=93.5).contains(&bpm), "unexpected bpm: {bpm}");

        for _ in 0..10 {
            t += step_93;
            assert!(tracker.handle(t, 0xf8).is_none());
        }

        let step_120 = 60_000_000 / (120 * 24);
        let mut updated = None;
        for _ in 0..30 {
            t += step_120;
            if let Some(ev) = tracker.handle(t, 0xf8) {
                updated = Some(ev);
            }
        }
        let updated = updated.expect("should emit updated BPM");
        let new_bpm = updated["bpm"].as_f64().unwrap();
        assert!(
            (119.5..=120.5).contains(&new_bpm),
            "unexpected updated bpm: {new_bpm}"
        );

        assert_eq!(
            tracker.handle(t + step_120, 0xfc),
            Some(json!({"playing": false, "bpm": Value::Null}))
        );
    }
}
