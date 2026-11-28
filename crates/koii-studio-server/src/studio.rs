use crate::events::Events;
use crate::factory::FactoryIndex;
use crate::midi::{self, Midi, Note};
use crate::packs::Packs;
use crate::pads::Pads;
use crate::player::Player;
use crate::samples::Samples;
use crate::sources::Sources;
use crate::uploads::Uploads;
use koii_notation::{
    build_score, layer, midi_file, note_name, note_pad, parse_target, render_pattern, Section,
};
use koii_studio::{tempo_override, DesignStore, Entry, Library, LibraryError};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::sync::{broadcast, Mutex};

pub type SharedStudio = Arc<Mutex<Studio>>;

pub struct Studio {
    library: Library,
    events: Events,
    player: Player,
    midi: Midi,
    samples: Samples,
    designs: DesignStore,
    sources: Sources,
    factory: FactoryIndex,
    pads: Pads,
    packs: Packs,
    uploads: Uploads,
}

impl Studio {
    pub fn new(library: Library) -> SharedStudio {
        let events = Events::new();
        let midi = Midi::new(events.clone());
        let player = Player::new(midi.sink(), events.clone());
        let samples = Samples::new(library.home().to_owned(), events.clone());
        let designs = DesignStore::new(library.home());
        let sources = Sources::new(library.home());
        let factory = FactoryIndex::new(library.home());
        let pads = Pads::new(library.home().to_owned(), events.clone(), samples.clone());
        let uploads = Uploads::new(
            library.home(),
            events.clone(),
            sources.clone(),
            samples.clone(),
        );
        let packs = Packs::new(
            library.home(),
            events.clone(),
            samples.clone(),
            pads.clone(),
            uploads.clone(),
        );
        Arc::new(Mutex::new(Self {
            library,
            events,
            player,
            midi,
            samples,
            designs,
            sources,
            factory,
            pads,
            packs,
            uploads,
        }))
    }

    pub fn subscribe(&self) -> broadcast::Receiver<Value> {
        self.events.subscribe()
    }

    pub fn activity(
        &mut self,
        source: &str,
        action: &str,
        mut arguments: Value,
        result: Result<Option<&str>, &LibraryError>,
    ) {
        if let Some(arguments) = arguments.as_object_mut() {
            for value in arguments.values_mut() {
                if let Some(text) = value.as_str() {
                    let mut chars = text.chars();
                    let mut short: String = chars.by_ref().take(5000).collect();
                    if chars.next().is_some() {
                        short.push('…');
                        *value = json!(short);
                    }
                }
            }
        }
        let (summary, error) = match result {
            Ok(result) => (result.and_then(|text| text.lines().next()), None),
            Err(error) => (None, Some(error.to_string())),
        };
        self.events.publish("activity", json!({
            "source": source, "action": action, "arguments": arguments, "result": summary, "error": error,
        }));
    }

    fn library_changed(&self) {
        self.events.publish("library", json!({}));
    }

    pub fn channel(&self) -> u8 {
        self.midi.channel()
    }

    pub fn events(&self) -> Events {
        self.events.clone()
    }

    pub fn factory(&self) -> FactoryIndex {
        self.factory.clone()
    }

    pub fn pads(&self) -> Pads {
        self.pads.clone()
    }

    pub fn packs(&self) -> Packs {
        self.packs.clone()
    }

    pub fn uploads(&self) -> Uploads {
        self.uploads.clone()
    }

    pub fn bounce_plan(&self, what: &str) -> Result<Value, LibraryError> {
        let (sections, label, _) = self.sections(what, None)?;
        let bpm = sections
            .first()
            .map(|section| section.bpm())
            .ok_or_else(|| LibraryError::Input(format!("'{label}' has nothing to record")))?;
        if sections.iter().any(|section| section.bpm() != bpm) {
            return Err(LibraryError::Input(format!(
                "'{label}' changes tempo, so it can't be one tempo-synced loop"
            )));
        }
        let bars = sections
            .iter()
            .map(|section| section.length_beats().as_f64())
            .sum::<f64>()
            / 4.0;
        let mut plan = Sources::bounce_plan(bars, f64::from(bpm))?;
        plan["what"] = json!(what);
        Ok(plan)
    }

    pub fn resolve_design(
        &self,
        input: Option<Value>,
        preset: Option<&str>,
    ) -> Result<Value, LibraryError> {
        if let Some(preset) = preset.filter(|name| !name.is_empty()) {
            return koii_studio::design::preset(preset);
        }
        match input {
            Some(Value::String(name)) => self.designs.get(&name),
            Some(input) if !input.is_null() => Ok(input),
            _ => Err(LibraryError::Input(
                "give a design (JSON), the name of a saved design, or preset=...".to_owned(),
            )),
        }
    }

    pub fn show_design(&self, design: Value) {
        self.events
            .publish("design", json!({"design": design, "source": "claude"}));
    }

    pub fn sources(&self) -> Sources {
        self.sources.clone()
    }

    pub fn designs(&self) -> &DesignStore {
        &self.designs
    }

    pub fn save_design(&self, design: &Value, name: Option<&str>) -> Result<String, LibraryError> {
        let name = self.designs.save(design, name)?;
        self.events.publish("designs", json!({"stage": "changed"}));
        Ok(name)
    }

    pub fn delete_design(&self, name: &str) -> Result<(), LibraryError> {
        self.designs.delete(name)?;
        self.events.publish("designs", json!({"stage": "changed"}));
        Ok(())
    }

    pub fn samples(&self) -> Samples {
        self.samples.clone()
    }

    pub fn connect(&mut self, port: Option<&str>, channel: u8) -> Result<String, LibraryError> {
        let player = &mut self.player;
        self.midi.connect(port, channel, || {
            player.stop();
        })
    }

    pub fn disconnect(&mut self) -> String {
        self.player.stop();
        self.midi.disconnect()
    }

    pub fn play(
        &mut self,
        what: &str,
        repeat: u16,
        looping: bool,
        bpm: Option<&Value>,
        now: bool,
    ) -> Result<String, LibraryError> {
        if !(1..=999).contains(&repeat) {
            return Err(LibraryError::Input("repeat must be 1-999".to_owned()));
        }
        let (sections, label, summary) = self.sections(what, bpm)?;
        self.midi.require_connected()?;
        let played: Vec<_> = (0..repeat).flat_map(|_| sections.iter().cloned()).collect();
        let reply = self.player.play(
            &played,
            self.channel(),
            looping,
            now,
            &label,
            playback_info(&played),
        )?;
        Ok([reply, summary, describe_sections(&played)]
            .into_iter()
            .filter(|line| !line.is_empty())
            .collect::<Vec<_>>()
            .join("\n"))
    }

    pub fn stop(&mut self) -> &'static str {
        if self.player.stop() {
            "stopped"
        } else {
            "nothing was playing"
        }
    }

    pub fn audition(
        &self,
        sound: &str,
        velocity: u8,
        pitch: Option<&str>,
    ) -> Result<String, LibraryError> {
        self.midi.require_connected()?;
        if !(1..=127).contains(&velocity) {
            return Err(LibraryError::Input("velocity must be 1-127".to_owned()));
        }
        let aliases = self.library.effective_aliases();
        let resolved = aliases
            .get(&sound.to_lowercase())
            .map_or(sound, String::as_str);
        let pitched = parse_target(resolved).is_some_and(|target| target.channel().is_some());
        let pitch = pitch.filter(|name| !name.is_empty());
        let steps = if pitch.is_some() || pitched {
            format!("{sound}: x\n{sound} notes: {}\n", pitch.unwrap_or("C1"))
        } else {
            format!("{sound}: x\n")
        };
        let pattern = self.library.parse(&steps)?;
        let track = &pattern.tracks()[0];
        let target = track.target();
        let label = target.label();
        if let Some(channel) = target.channel() {
            let chord = &track.chords()[0];
            self.midi.audition(
                chord
                    .iter()
                    .map(|&note| Note {
                        channel,
                        note,
                        velocity,
                        on: true,
                    })
                    .collect(),
            )?;
            Ok(format!(
                "played {sound} → {label} at {}",
                note_name(chord[0])
            ))
        } else {
            let note = target.note().ok_or_else(|| missing(sound))?;
            self.midi.audition(vec![Note {
                channel: self.channel(),
                note,
                velocity,
                on: true,
            }])?;
            Ok(format!("played {sound} → {label} (note {note})"))
        }
    }

    pub fn check(&self, text: &str) -> Result<String, LibraryError> {
        Ok(format!(
            "OK\n{}",
            render_pattern(&self.library.parse(text)?)
        ))
    }

    pub fn check_pattern(&self, text: &str) -> Result<Value, LibraryError> {
        let pattern = self.library.parse(text)?;
        let mut result = pattern.to_json();
        result["score"] = build_score(&pattern).to_json();
        Ok(result)
    }

    pub fn arrangement(&self, text: &str, bpm: Option<&Value>) -> Result<Value, LibraryError> {
        let sections = self.library.expand(text, tempo_override(bpm)?)?;
        Ok(playback_info(&sections))
    }

    pub fn save_pattern(&mut self, name: &str, text: &str) -> Result<String, LibraryError> {
        let (pattern, updated) = self.library.save_pattern_with_status(name, text)?;
        self.library_changed();
        let operation = if updated { "updated" } else { "saved" };
        Ok(format!(
            "{operation} pattern '{name}'\n{}",
            render_pattern(&pattern)
        ))
    }

    pub fn save_song(
        &mut self,
        name: &str,
        arrangement: &str,
        bpm: Option<Value>,
    ) -> Result<String, LibraryError> {
        let sections = self.library.save_checked_song(name, arrangement, bpm)?;
        self.library_changed();
        Ok(format!(
            "saved song '{name}'\n{}",
            describe_sections(&sections)
        ))
    }

    pub fn delete(&mut self, name: &str) -> Result<String, LibraryError> {
        let result = self.library.delete(name)?;
        self.library_changed();
        Ok(result)
    }

    pub fn set_alias(&mut self, name: &str, target: &str) -> Result<String, LibraryError> {
        let target = self.library.set_alias(name, target)?;
        self.library_changed();
        Ok(format!("'{}' now plays {target}", name.to_lowercase()))
    }

    pub fn remove_alias(&mut self, name: &str) -> Result<String, LibraryError> {
        let result = self.library.remove_alias(name)?;
        self.library_changed();
        Ok(result)
    }

    pub fn show(&self, name: &str) -> Result<String, LibraryError> {
        match self.library.lookup(name) {
            Some(Entry::Pattern(stored)) => {
                let text = self.library.patterns()[stored].text.trim();
                let pattern = self
                    .library
                    .get_pattern(stored)?
                    .ok_or_else(|| missing(name))?;
                Ok(format!(
                    "pattern '{stored}':\n{text}\n\n{}",
                    render_pattern(&pattern)
                ))
            }
            Some(Entry::Song(stored)) => {
                let song = &self.library.songs()[stored];
                let bpm = tempo_override(song.bpm.as_ref())?;
                let sections = self.library.expand(&song.arrangement, bpm)?;
                let tempo = bpm.map_or_else(String::new, |bpm| {
                    let shown = song
                        .bpm
                        .as_ref()
                        .and_then(Value::as_str)
                        .map_or_else(|| bpm.to_string(), str::to_owned);
                    format!(" (at {shown} BPM)")
                });
                Ok(format!(
                    "song '{stored}': {}{tempo}\n{}",
                    song.arrangement.trim(),
                    describe_sections(&sections)
                ))
            }
            None => {
                let names = self.library.names();
                let names = if names.is_empty() {
                    "nothing yet".to_owned()
                } else {
                    names.join(", ")
                };
                Err(LibraryError::Input(format!(
                    "nothing saved as '{name}'. Saved: {names}"
                )))
            }
        }
    }

    pub fn list_library(&self) -> String {
        let mut patterns = Vec::new();
        let mut songs = Vec::new();
        for name in self.library.names() {
            match self.library.get_pattern(name) {
                Ok(Some(pattern)) => patterns.push(format!(
                    "pattern  {name}: {} · {} steps · {} BPM",
                    pattern.track_names().collect::<Vec<_>>().join(", "),
                    pattern.step_count(),
                    pattern.bpm(),
                )),
                Err(error) => {
                    let detail = error.0.last().map_or("", |issue| &issue.message);
                    patterns.push(format!("pattern  {name}: (doesn't parse: {detail})"));
                }
                Ok(None) => {
                    if let Some(song) = self.library.songs().get(name) {
                        songs.push(format!("song     {name}: {}", song.arrangement.trim()));
                    }
                }
            }
        }
        patterns.extend(songs);
        if patterns.is_empty() {
            "nothing saved yet. save_pattern(name, text) stores a pattern".to_owned()
        } else {
            patterns.join("\n")
        }
    }

    pub fn status(&self, url: Option<&str>) -> String {
        format!(
            "device: {}\nplaying: {}\nlibrary: {} patterns, {} songs ({})\nvisualiser: {}\nbackups: {}",
            self.midi.status(), self.player.status().as_deref().unwrap_or("nothing"),
            self.library.patterns().len(), self.library.songs().len(), self.library.path().display(),
            url.unwrap_or("not running"), self.samples.backup_status_text(),
        )
    }

    pub fn state(&self) -> Value {
        let mut patterns = Vec::new();
        let mut songs = Vec::new();
        for name in self.library.names() {
            if let Some(saved) = self.library.patterns().get(name) {
                let mut item = json!({"name": name, "text": saved.text});
                match self.library.get_pattern(name) {
                    Ok(Some(pattern)) => {
                        item["bpm"] = json!(pattern.bpm());
                        item["length"] = json!(pattern.step_count());
                        item["beats"] = json!(pattern.length_beats().as_f64());
                        item["tracks"] = json!(pattern.track_names().collect::<Vec<_>>());
                    }
                    Ok(None) => (),
                    Err(error) => item["error"] = json!(error.to_string()),
                }
                patterns.push(item);
            }
            if let Some(song) = self.library.songs().get(name) {
                songs.push(json!({"name": name, "arrangement": song.arrangement, "bpm": song.bpm}));
            }
        }
        let (ports, port_error) = match midi::list_ports() {
            Ok(ports) => (ports, None),
            Err(error) => (Vec::new(), Some(error.to_string())),
        };
        let (history, pass) = self.events.state();
        json!({
            "connection": self.midi.state(), "ports": ports, "port_error": port_error,
            "playing": self.player.status(), "pass": pass, "activity": history,
            "library": {"patterns": patterns, "songs": songs},
            "kit": self.kit_state(),
        })
    }

    fn kit_state(&self) -> Value {
        let aliases = self.library.effective_aliases();
        let pads: Vec<_> = (36..=83).filter_map(|note| {
            let pad = note_pad(note)?;
            let names: Vec<_> = aliases.iter().filter(|(_, target)| **target == pad).map(|(name, _)| name).collect();
            Some(json!({
                "pad": pad, "note": note, "project_1_sound": PROJECT_1_SOUNDS.get((note - 36) as usize), "aliases": names,
            }))
        }).collect();
        json!({"aliases": aliases, "custom": self.library.aliases(), "pads": pads})
    }

    pub fn show_kit(&self) -> String {
        let kit = self.kit_state();
        let mut lines = vec!["pad      note  factory Project 1 sound   aliases".to_owned()];
        for row in kit["pads"].as_array().into_iter().flatten() {
            let pad = row["pad"].as_str().unwrap_or("");
            let note = row["note"].to_string();
            let name = row["project_1_sound"].as_str().unwrap_or("-");
            let aliases = row["aliases"]
                .as_array()
                .into_iter()
                .flatten()
                .filter_map(Value::as_str)
                .collect::<Vec<_>>()
                .join(", ");
            lines.push(format!("{pad:<8} {note:<5} {name:<25} {aliases}"));
        }
        let pitched: Vec<_> = self
            .library
            .effective_aliases()
            .into_iter()
            .filter(|(_, target)| {
                parse_target(target).is_some_and(|target| target.channel().is_some())
            })
            .map(|(name, target)| format!("{name} → {target}"))
            .collect();
        if !pitched.is_empty() {
            lines.push(format!("pitched aliases: {}", pitched.join(", ")));
        }
        let custom = self.library.aliases();
        if !custom.is_empty() {
            let aliases: Vec<_> = custom
                .iter()
                .map(|(name, target)| format!("{name} → {target}"))
                .collect();
            lines.push(format!("your aliases: {}", aliases.join(", ")));
        }
        lines.push("Sounds are the factory Project 1 layout as transcribed by the community; if your pads differ, use set_alias(name, pad).".to_owned());
        lines.join("\n")
    }

    fn sections(
        &self,
        what: &str,
        bpm: Option<&Value>,
    ) -> Result<(Vec<Arc<Section>>, String, String), LibraryError> {
        if looks_like_pattern(what) {
            let mut pattern = self.library.parse(what)?;
            if let Some(bpm) = tempo_override(bpm)? {
                pattern.set_bpm(bpm)?;
            }
            let summary = render_pattern(&pattern);
            let section = layer(vec![("pattern".to_owned(), Arc::new(pattern))], None)?;
            Ok((vec![Arc::new(section)], "pattern".to_owned(), summary))
        } else {
            Ok((
                self.library.expand(what, tempo_override(bpm)?)?,
                what.trim().to_owned(),
                String::new(),
            ))
        }
    }

    pub fn midi(
        &self,
        what: &str,
        bpm: Option<&Value>,
    ) -> Result<(Vec<u8>, String, f64), LibraryError> {
        let (sections, label, _) = self.sections(what, bpm)?;
        let seconds = total_seconds(&sections);
        Ok((midi_file(&sections, self.channel(), 480)?, label, seconds))
    }

    pub fn musicxml(&self, what: &str) -> Result<(String, String), LibraryError> {
        if looks_like_pattern(what) {
            let pattern = self.library.parse(what)?;
            return Ok((
                build_score(&pattern).musicxml("koii studio pattern"),
                "pattern".to_owned(),
            ));
        }
        let name = what.trim();
        let pattern = self.library.get_pattern(name)?.ok_or_else(|| {
            LibraryError::Input(format!(
                "no pattern named '{name}'. Sheet music works for one pattern at a time",
            ))
        })?;
        let Some(Entry::Pattern(stored)) = self.library.lookup(name) else {
            return Err(missing(name));
        };
        Ok((build_score(&pattern).musicxml(stored), stored.to_owned()))
    }

    pub fn export_midi(
        &self,
        what: &str,
        filename: Option<&str>,
        bpm: Option<&Value>,
    ) -> Result<String, LibraryError> {
        let (midi, label, seconds) = self.midi(what, bpm)?;
        let path = self.save_export(
            filename.filter(|name| !name.is_empty()).unwrap_or(&label),
            ".mid",
            &midi,
        )?;
        Ok(format!("wrote {} ({seconds:.1}s)", path.display()))
    }

    pub fn export_musicxml(
        &self,
        what: &str,
        filename: Option<&str>,
    ) -> Result<String, LibraryError> {
        let (score, label) = self.musicxml(what)?;
        let path = self.save_export(
            filename.filter(|name| !name.is_empty()).unwrap_or(&label),
            ".musicxml",
            score.as_bytes(),
        )?;
        Ok(format!(
            "wrote {} (opens in MuseScore, Dorico, Sibelius, Finale…)",
            path.display()
        ))
    }

    fn save_export(
        &self,
        filename: &str,
        suffix: &str,
        bytes: &[u8],
    ) -> Result<PathBuf, LibraryError> {
        let name = Path::new(filename)
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("");
        let name = name.strip_suffix(suffix).unwrap_or(name);
        let mut stem = String::new();
        let mut outside_name = false;
        for ch in name.chars() {
            if ch.is_alphanumeric() || matches!(ch, '_' | '-' | ' ') {
                stem.push(ch);
                outside_name = false;
            } else if !outside_name {
                stem.push('_');
                outside_name = true;
            }
        }
        let limited: String = stem.chars().take(60).collect();
        let stem = limited.trim_matches(['_', ' ']);
        let stem = if stem.is_empty() { "pattern" } else { stem };
        let dir = self.library.home().join("exports");
        fs::create_dir_all(&dir).map_err(|source| LibraryError::Io {
            path: dir.clone(),
            source,
        })?;
        let path = dir.join(format!("{stem}{suffix}"));
        fs::write(&path, bytes).map_err(|source| LibraryError::Io {
            path: path.clone(),
            source,
        })?;
        Ok(path)
    }
}

impl Drop for Studio {
    fn drop(&mut self) {
        self.samples.cancel_backup();
        self.disconnect();
    }
}

fn playback_info(sections: &[Arc<Section>]) -> Value {
    let mut index = HashMap::new();
    let mut unique = Vec::new();
    let mut order = Vec::new();
    for section in sections {
        let position = *index.entry(Arc::as_ptr(section)).or_insert_with(|| {
                let position = unique.len();
                let patterns: Vec<_> = section.patterns.iter().map(|(name, pattern)| {
                    let mut data = pattern.to_json();
                    data["name"] = json!(name);
                    data
                }).collect();
                unique.push(json!({
                    "label": section.label, "bpm": section.bpm(), "beats": section.length_beats().as_f64(),
                    "seconds": section.seconds(), "patterns": patterns,
                }));
                position
            });
        order.push(position);
    }
    json!({"sections": unique, "order": order, "seconds": total_seconds(sections)})
}

fn missing(name: &str) -> LibraryError {
    LibraryError::Input(format!("nothing saved as '{name}'"))
}

fn looks_like_pattern(text: &str) -> bool {
    text.contains(':') || text.trim().starts_with('@')
}

fn total_seconds(sections: &[Arc<Section>]) -> f64 {
    sections.iter().map(|section| section.seconds()).sum()
}

fn describe_sections(sections: &[Arc<Section>]) -> String {
    let mut lines = Vec::new();
    for run in sections.chunk_by(Arc::ptr_eq) {
        let section = &run[0];
        let repeat = if run.len() > 1 {
            format!(" ×{}", run.len())
        } else {
            String::new()
        };
        lines.push(format!(
            "  {}{repeat}  ({} beats @ {} BPM)",
            section.label,
            section.length_beats(),
            section.bpm()
        ));
    }
    lines.push(format!("total {:.1}s", total_seconds(sections)));
    lines.join("\n")
}

// The factory layout from device.kit_rows, in MIDI note order. Group D has no transcribed sounds.
const PROJECT_1_SOUNDS: [&str; 36] = [
    "MICRO KICK",
    "NT ALT KICK",
    "NT CLAP",
    "NT SNARE",
    "NT SNARE ALT",
    "NT RIMSHOT",
    "NT TAMBO",
    "NT HH CLOSED",
    "NT HH OPEN",
    "NT PERC",
    "NT RIDE",
    "NT RIDE C",
    "NT BASS",
    "MP3K SUB",
    "CAT ENVELOPE",
    "PRODIGY SUB",
    "OB SUB",
    "SYNTH 4TH HIT",
    "P.SIX SIMPLE",
    "TUBRO BASS",
    "BASIC",
    "UPRIGHT SUB",
    "E BASS PICK",
    "S95X ROUND",
    "BLUE",
    "ULTRA",
    "SKYLINE STRING",
    "EPIANO 360",
    "EPIANO 360 BASS",
    "SYNTH MICRO FUNK",
    "CELLO 360",
    "NT PERC",
    "SKY LEAD",
    "PLING CHORD",
    "LOOK ORGAN",
    "NT CHORDY",
];
