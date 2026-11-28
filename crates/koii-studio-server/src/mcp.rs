use crate::midi;
use crate::studio::{SharedStudio, Studio};
use crate::web::Web;
use koii_studio::{design, LibraryError};
use rmcp::{
    handler::server::{
        router::{prompt::PromptRouter, tool::ToolRouter},
        wrapper::Parameters,
    },
    model::{
        CallToolResult, ContentBlock, Implementation, PromptMessage, Role, ServerCapabilities,
        ServerConfig,
    },
    prompt, prompt_handler, prompt_router, schemars, tool, tool_handler, tool_router, ErrorData,
    ServerHandler,
};
use serde::Deserialize;
use serde_json::{json, Map, Value};

#[derive(Deserialize, schemars::JsonSchema)]
struct Check {
    text: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Name {
    name: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct SaveDesign {
    design: Map<String, Value>,
    name: Option<String>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct SavePattern {
    name: String,
    text: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct SaveSong {
    name: String,
    arrangement: String,
    bpm: Option<u16>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Alias {
    name: String,
    target: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Midi {
    what: String,
    filename: Option<String>,
    bpm: Option<u16>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct MusicXml {
    what: String,
    filename: Option<String>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Open {
    #[serde(default = "open_by_default")]
    open_browser: bool,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Connect {
    port: Option<String>,
    #[serde(default = "one")]
    channel: u8,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Play {
    what: String,
    #[serde(default = "one_repeat")]
    repeat: u16,
    #[serde(default, rename = "loop")]
    looping: bool,
    bpm: Option<u16>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Audition {
    sound: String,
    #[serde(default = "default_velocity")]
    velocity: u8,
    note: Option<String>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct SoundSearch {
    search: Option<String>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Slot {
    slot: u16,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct BeatPrompt {
    style: Option<String>,
    bpm: Option<String>,
}

fn one() -> u8 {
    1
}
fn one_repeat() -> u16 {
    1
}
fn default_velocity() -> u8 {
    100
}

fn open_by_default() -> bool {
    true
}

#[derive(Clone)]
pub struct Mcp {
    studio: SharedStudio,
    web: Web,
    tool_router: ToolRouter<Self>,
    prompt_router: PromptRouter<Self>,
}

impl Mcp {
    pub fn new(studio: SharedStudio, web: Web) -> Self {
        Self {
            studio,
            web,
            tool_router: Self::tool_router(),
            prompt_router: Self::prompt_router(),
        }
    }

    async fn invoke(
        &self,
        name: &str,
        args: Value,
        action: impl FnOnce(&mut Studio) -> Result<String, LibraryError>,
    ) -> CallToolResult {
        self.invoke_with_activity(name, args, true, action).await
    }

    async fn invoke_with_activity(
        &self,
        name: &str,
        args: Value,
        summarise_text: bool,
        action: impl FnOnce(&mut Studio) -> Result<String, LibraryError>,
    ) -> CallToolResult {
        let mut studio = self.studio.lock().await;
        let result = action(&mut studio);
        studio.activity(
            "claude",
            name,
            args,
            result
                .as_ref()
                .map(|text| summarise_text.then_some(text.as_str())),
        );
        match result {
            Ok(text) => CallToolResult::success(vec![ContentBlock::text(text)]),
            Err(error) => CallToolResult::error(vec![ContentBlock::text(format!(
                "Error executing tool {name}: {error}"
            ))]),
        }
    }
}

#[tool_handler(router = self.tool_router)]
#[prompt_handler(router = self.prompt_router)]
impl ServerHandler for Mcp {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().enable_prompts().build())
            .with_server_info(Implementation::new("koii-studio", env!("CARGO_PKG_VERSION")))
            .with_instructions("This Koii Studio backend provides pattern notation, saved arrangements and MIDI or MusicXML export.")
    }
}

#[tool_router]
impl Mcp {
    #[tool(
        description = "Every engine, effect and setting a design can use, with ranges, units and defaults."
    )]
    async fn sound_design_schema(&self) -> CallToolResult {
        self.invoke_with_activity("sound_design_schema", json!({}), false, |_| {
            Ok(design::SCHEMA_JSON.trim().to_owned())
        })
        .await
    }

    #[tool(description = "Preset names by category and kit styles for the sound designer.")]
    async fn sound_presets(&self) -> CallToolResult {
        self.invoke_with_activity("sound_presets", json!({}), false, |_| {
            design::catalogue().map(|value| value.to_string())
        })
        .await
    }

    #[tool(description = "Keep a design in the library under its name, or the name given.")]
    async fn save_design(&self, Parameters(args): Parameters<SaveDesign>) -> CallToolResult {
        let mut activity = json!({"design": args.design.get("name").map_or_else(
            || "{…}".to_owned(), |name| format!("design '{}'", name.as_str().unwrap_or_default()),
        )});
        if let Some(name) = &args.name {
            activity["name"] = json!(name);
        }
        self.invoke("save_design", activity, |studio| {
            let name = studio.save_design(&Value::Object(args.design), args.name.as_deref())?;
            Ok(format!("saved design '{name}'"))
        })
        .await
    }

    #[tool(description = "Saved designs, their device slots, and the recorded or loaded sources.")]
    async fn list_designs(&self) -> CallToolResult {
        self.invoke_with_activity("list_designs", json!({}), false, |studio| {
            studio.designs().listing().map(|value| value.to_string())
        })
        .await
    }

    #[tool(description = "Every pad with its MIDI note, factory Project 1 sound, and aliases.")]
    async fn show_kit(&self) -> CallToolResult {
        self.invoke("show_kit", json!({}), |studio| Ok(studio.show_kit()))
            .await
    }
    #[tool(description = "List sounds on the EP-133, optionally filtered by name.")]
    async fn list_device_sounds(
        &self,
        Parameters(args): Parameters<SoundSearch>,
    ) -> CallToolResult {
        let samples = self.studio.lock().await.samples();
        let arguments = json!({"search": args.search});
        let result = samples.summary(args.search).await;
        self.invoke("list_device_sounds", arguments, |_| result)
            .await
    }

    #[tool(description = "Audition a sample slot on the EP-133.")]
    async fn play_sample(&self, Parameters(args): Parameters<Slot>) -> CallToolResult {
        let samples = self.studio.lock().await.samples();
        let result = samples.audition(args.slot).await;
        self.invoke("play_sample", json!({"slot": args.slot}), |_| result)
            .await
    }

    #[tool(
        description = "Copy samples and projects from the EP-133 to a local backup in the background."
    )]
    async fn backup_device(&self) -> CallToolResult {
        self.invoke("backup_device", json!({}), |studio| {
            studio.samples().start_backup()
        })
        .await
    }

    #[tool(description = "Cancel the active EP-133 backup after the current sample.")]
    async fn cancel_backup(&self) -> CallToolResult {
        self.invoke("cancel_backup", json!({}), |studio| {
            Ok(studio.samples().cancel_backup().to_owned())
        })
        .await
    }

    #[tool(description = "List MIDI output ports on this computer.")]
    async fn list_midi_ports(&self) -> CallToolResult {
        let ports = midi::list_ports();
        let mut studio = self.studio.lock().await;
        studio.activity(
            "claude",
            "list_midi_ports",
            json!({}),
            ports.as_ref().map(|_| None),
        );
        match ports {
            Ok(ports) => {
                let mut result = CallToolResult::success(
                    ports.iter().cloned().map(ContentBlock::text).collect(),
                );
                result.structured_content = Some(json!({"result": ports}));
                result
            }
            Err(error) => CallToolResult::error(vec![ContentBlock::text(format!(
                "Error executing tool list_midi_ports: {error}"
            ))]),
        }
    }

    #[tool(description = "Connect to an EP-133 MIDI port or the browser simulator.")]
    async fn connect(&self, Parameters(args): Parameters<Connect>) -> CallToolResult {
        self.invoke(
            "connect",
            json!({"port": args.port, "channel": args.channel}),
            |studio| studio.connect(args.port.as_deref(), args.channel),
        )
        .await
    }

    #[tool(description = "Stop playback and close the MIDI connection.")]
    async fn disconnect(&self) -> CallToolResult {
        self.invoke("disconnect", json!({}), |studio| Ok(studio.disconnect()))
            .await
    }

    #[tool(
        description = "Play notation, a saved pattern, or an arrangement. Loop edits switch at the end of the current pass."
    )]
    async fn play(&self, Parameters(args): Parameters<Play>) -> CallToolResult {
        self.invoke("play", json!({"what": args.what, "repeat": args.repeat, "loop": args.looping, "bpm": args.bpm}), |studio| {
            studio.play(&args.what, args.repeat, args.looping, args.bpm.map(Value::from).as_ref(), false)
        }).await
    }

    #[tool(description = "Stop playback and release held notes.")]
    async fn stop(&self) -> CallToolResult {
        self.invoke("stop", json!({}), |studio| Ok(studio.stop().to_owned()))
            .await
    }

    #[tool(description = "Audition one sound while the current pattern keeps playing.")]
    async fn audition(&self, Parameters(args): Parameters<Audition>) -> CallToolResult {
        self.invoke(
            "audition",
            json!({"sound": args.sound, "velocity": args.velocity, "note": args.note}),
            |studio| studio.audition(&args.sound, args.velocity, args.note.as_deref()),
        )
        .await
    }

    #[tool(description = "Connection, what's playing, and what's saved.")]
    async fn status(&self) -> CallToolResult {
        let url = self.web.url().await;
        self.invoke("status", json!({}), |studio| {
            Ok(studio.status(url.as_deref()))
        })
        .await
    }

    #[tool(description = "Open the live visualiser and return its local URL.")]
    async fn open_visualiser(&self, Parameters(args): Parameters<Open>) -> CallToolResult {
        let result = self
            .web
            .start(self.studio.clone())
            .await
            .map_err(|error| LibraryError::Input(error.to_string()))
            .and_then(|url| {
                if args.open_browser {
                    crate::open_browser(&url)
                        .map_err(|error| LibraryError::Input(error.to_string()))?;
                }
                Ok(format!("visualiser at {url}"))
            });
        self.invoke(
            "open_visualiser",
            json!({"open_browser": args.open_browser}),
            |_| result,
        )
        .await
    }

    #[tool(description = "Validate pattern text, with located errors or a normalised view.")]
    async fn check_pattern(&self, Parameters(args): Parameters<Check>) -> CallToolResult {
        self.invoke("check_pattern", json!({"text": args.text}), |studio| {
            studio.check(&args.text)
        })
        .await
    }

    #[tool(description = "Save a named pattern in the studio library.")]
    async fn save_pattern(&self, Parameters(args): Parameters<SavePattern>) -> CallToolResult {
        self.invoke(
            "save_pattern",
            json!({"name": args.name, "text": args.text}),
            |studio| studio.save_pattern(&args.name, &args.text),
        )
        .await
    }

    #[tool(description = "Save an arrangement of library patterns and songs.")]
    async fn save_song(&self, Parameters(args): Parameters<SaveSong>) -> CallToolResult {
        self.invoke(
            "save_song",
            json!({"name": args.name, "arrangement": args.arrangement, "bpm": args.bpm}),
            |studio| studio.save_song(&args.name, &args.arrangement, args.bpm.map(Value::from)),
        )
        .await
    }

    #[tool(description = "Show a saved pattern or song.")]
    async fn show(&self, Parameters(args): Parameters<Name>) -> CallToolResult {
        self.invoke("show", json!({"name": args.name}), |studio| {
            studio.show(&args.name)
        })
        .await
    }

    #[tool(description = "List saved patterns and songs.")]
    async fn list_library(&self) -> CallToolResult {
        self.invoke(
            "list_library",
            json!({}),
            |studio| Ok(studio.list_library()),
        )
        .await
    }

    #[tool(description = "Delete a saved pattern or song.")]
    async fn delete(&self, Parameters(args): Parameters<Name>) -> CallToolResult {
        self.invoke("delete", json!({"name": args.name}), |studio| {
            studio.delete(&args.name)
        })
        .await
    }

    #[tool(description = "Name a pad, MIDI note or channel for pattern notation.")]
    async fn set_alias(&self, Parameters(args): Parameters<Alias>) -> CallToolResult {
        self.invoke(
            "set_alias",
            json!({"name": args.name, "target": args.target}),
            |studio| studio.set_alias(&args.name, &args.target),
        )
        .await
    }

    #[tool(description = "Remove a custom alias and restore its built-in mapping when present.")]
    async fn remove_alias(&self, Parameters(args): Parameters<Name>) -> CallToolResult {
        self.invoke("remove_alias", json!({"name": args.name}), |studio| {
            studio.remove_alias(&args.name)
        })
        .await
    }

    #[tool(description = "Export a pattern, song or arrangement as a MIDI file.")]
    async fn export_midi(&self, Parameters(args): Parameters<Midi>) -> CallToolResult {
        self.invoke(
            "export_midi",
            json!({"what": args.what, "filename": args.filename, "bpm": args.bpm}),
            |studio| {
                studio.export_midi(
                    &args.what,
                    args.filename.as_deref(),
                    args.bpm.map(Value::from).as_ref(),
                )
            },
        )
        .await
    }

    #[tool(description = "Export sheet music for one pattern as a MusicXML file.")]
    async fn export_musicxml(&self, Parameters(args): Parameters<MusicXml>) -> CallToolResult {
        self.invoke(
            "export_musicxml",
            json!({"what": args.what, "filename": args.filename}),
            |studio| studio.export_musicxml(&args.what, args.filename.as_deref()),
        )
        .await
    }
}

#[prompt_router]
impl Mcp {
    #[prompt(description = "The full koii studio pattern notation spec.")]
    fn notation_guide(&self) -> Vec<PromptMessage> {
        vec![PromptMessage::new_text(
            Role::User,
            include_str!("../../../NOTATION.md"),
        )]
    }

    #[prompt(description = "EP-133 MIDI facts, setup for pitched tracks, and troubleshooting.")]
    fn device_guide(&self) -> Vec<PromptMessage> {
        vec![PromptMessage::new_text(
            Role::User,
            include_str!("../../../DEVICE.md"),
        )]
    }

    #[prompt(description = "Start a collaborative beat-making session.")]
    fn make_a_beat(
        &self,
        Parameters(args): Parameters<BeatPrompt>,
    ) -> Result<Vec<PromptMessage>, ErrorData> {
        let style = args.style.as_deref().unwrap_or("boom bap");
        let bpm = args
            .bpm
            .as_deref()
            .unwrap_or("90")
            .trim()
            .parse::<i64>()
            .map_err(|_| ErrorData::invalid_params("bpm must be a whole number", None))?;
        Ok(vec![PromptMessage::new_text(Role::User, format!(
            "Let's make a {style} beat at around {bpm} BPM on my EP-133. Connect to it, check the kit, then write \
             a one-bar drum pattern, check it, and play it on loop. Keep the loop running while we iterate: \
             propose one change at a time, play it (it'll switch at the end of the loop), and save versions we like. \
             When we have a few parts, arrange them into a song."
        ))])
    }
}
