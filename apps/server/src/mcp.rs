use crate::factory;
use crate::midi;
use crate::studio::{SharedStudio, Studio};
use crate::uploads::UploadInput;
use crate::web::Web;
use koii_studio::{design, kit, synth, variation, LibraryError};
use rmcp::{
    handler::server::{
        router::{prompt::PromptRouter, tool::ToolRouter},
        wrapper::Parameters,
    },
    model::{
        CallToolResult, ContentBlock, Implementation, Prompt, PromptMessage, Role,
        ServerCapabilities, ServerConfig, Tool,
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

#[derive(Deserialize, schemars::JsonSchema)]
struct GetPads {
    group: Option<String>,
    pad: Option<String>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct SetPad {
    pad: String,
    sound: Option<u16>,
    channel: Option<String>,
    mode: Option<String>,
    level: Option<i64>,
    attack: Option<i64>,
    release: Option<i64>,
    pan: Option<i64>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Project {
    project: u16,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct InstallPack {
    name: String,
    project: u16,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct UploadSample {
    path: String,
    slot: Option<u16>,
    name: Option<String>,
    #[serde(default)]
    keep_stereo: bool,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct DesignSound {
    design: Option<Value>,
    preset: Option<String>,
    #[serde(default = "open_by_default")]
    show: bool,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct VarySound {
    design: Value,
    #[serde(default = "default_variation_amount")]
    amount: f64,
    locks: Option<Vec<String>>,
    #[serde(default = "default_variation_count")]
    count: i64,
    seed: Option<i64>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct MorphSounds {
    a: Value,
    b: Value,
    #[serde(default = "midpoint")]
    t: f64,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct UploadDesign {
    design: Value,
    slot: Option<u16>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct ChangeSound {
    slot: u16,
    playmode: Option<String>,
    attack: Option<i64>,
    release: Option<i64>,
    amplitude: Option<i64>,
    bpm: Option<f64>,
    bars: Option<f64>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct MakeKit {
    #[serde(default = "default_kit_style")]
    style: String,
    #[serde(default)]
    upload: bool,
    first_slot: Option<u16>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct ChopSource {
    source: String,
    slices: Option<i64>,
    starts: Option<Vec<f64>>,
    #[serde(default = "midpoint")]
    sensitivity: f64,
    #[serde(default)]
    upload: bool,
    first_slot: Option<u16>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct FactorySounds {
    category: Option<String>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct DesignPrompt {
    idea: Option<String>,
}

fn default_variation_amount() -> f64 {
    0.3
}
fn default_variation_count() -> i64 {
    4
}
fn midpoint() -> f64 {
    0.5
}
fn default_kit_style() -> String {
    "808".to_owned()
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

#[derive(Deserialize)]
struct Catalog {
    tools: Vec<Tool>,
    prompts: Vec<Prompt>,
}

impl Mcp {
    pub fn new(studio: SharedStudio, web: Web) -> Self {
        let catalog: Catalog = serde_json::from_str(include_str!("../assets/mcp-catalog.json"))
            .expect("the bundled MCP catalog is valid");
        let mut tool_router = Self::tool_router();
        for tool in catalog.tools {
            let route = tool_router
                .map
                .get_mut(tool.name.as_ref())
                .expect("a frozen tool has a Rust handler");
            route.attr = tool;
        }
        let mut prompt_router = Self::prompt_router();
        for prompt in catalog.prompts {
            let route = prompt_router
                .map
                .get_mut(prompt.name.as_str())
                .expect("a frozen prompt has a Rust handler");
            route.attr = prompt;
        }
        Self {
            studio,
            web,
            tool_router,
            prompt_router,
        }
    }

    fn text_result(&self, name: &str, text: String) -> CallToolResult {
        let structured = self
            .tool_router
            .map
            .get(name)
            .filter(|route| route.attr.output_schema.is_some())
            .map(|_| json!({"result": text}));
        let mut result = CallToolResult::success(vec![ContentBlock::text(text)]);
        result.structured_content = structured;
        result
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
            Ok(text) => self.text_result(name, text),
            Err(error) => CallToolResult::error(vec![ContentBlock::text(format!(
                "Error executing tool {name}: {error}"
            ))]),
        }
    }
    async fn complete(
        &self,
        name: &str,
        arguments: Value,
        result: Result<Value, LibraryError>,
    ) -> CallToolResult {
        let summary = result.as_ref().map(|value| {
            value.as_str().or_else(|| {
                value["message"]
                    .as_str()
                    .or_else(|| value["summary"].as_str())
            })
        });
        self.studio
            .lock()
            .await
            .activity("claude", name, arguments, summary);
        match result {
            Ok(Value::String(text)) => self.text_result(name, text),
            Ok(value) => CallToolResult::success(vec![ContentBlock::text(pretty_json(&value))]),
            Err(error) => CallToolResult::error(vec![ContentBlock::text(format!(
                "Error executing tool {name}: {error}"
            ))]),
        }
    }

    async fn render_design(&self, design: Value) -> Result<(String, Value), LibraryError> {
        let (sources, factory) = {
            let studio = self.studio.lock().await;
            (studio.sources(), studio.factory())
        };
        let worker = crate::web::PREVIEW_WORKERS
            .acquire()
            .await
            .map_err(|error| LibraryError::Internal(error.to_string()))?;
        tokio::task::spawn_blocking(move || {
            let _worker = worker;
            let preview = synth::preview(&design, |id| sources.load(id))?;
            let similar = factory.nearest(&preview.pcm, preview.channels, 3);
            Ok((factory::describe(&preview, &similar), preview.design))
        })
        .await
        .map_err(|error| LibraryError::Internal(format!("sound preview failed: {error}")))?
    }
}

#[tool_handler(router = self.tool_router)]
#[prompt_handler(router = self.prompt_router)]
impl ServerHandler for Mcp {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(
            ServerCapabilities::builder()
                .enable_tools()
                .enable_prompts()
                .build(),
        )
        .with_server_info(Implementation::new(
            "koii-studio",
            env!("CARGO_PKG_VERSION"),
        ))
        .with_instructions(include_str!("../assets/mcp-instructions.txt"))
    }
}

#[tool_router]
impl Mcp {
    #[tool(
        description = "Read the pads in the current EP-133 project, optionally filtered by group or pad."
    )]
    async fn get_pads(&self, Parameters(args): Parameters<GetPads>) -> CallToolResult {
        let pads = self.studio.lock().await.pads();
        let arguments = json!({"group": args.group, "pad": args.pad});
        let result = pads.get(args.group, args.pad).await.map(|value| {
            let mut lines = vec![format!("project {}:", value["project"])];
            for pad in value["pads"].as_array().into_iter().flatten() {
                let name = pad["pad"].as_str().unwrap_or_default();
                let channel = pad["channel"].as_u64().filter(|&n| n > 0);
                let sound = pad["sound"].as_u64().unwrap_or_default();
                if sound == 0 {
                    let tail = channel.map_or(String::new(), |channel| format!(" · ch{channel}"));
                    lines.push(format!("  {name:<7} empty{tail}"));
                } else {
                    let channel =
                        channel.map_or("no channel".to_owned(), |channel| format!("ch{channel}"));
                    let mode = pad["mode"].as_str().unwrap_or_default();
                    lines.push(format!(
                        "  {name:<7} sound {sound:>3} · {channel} · {mode} · level {} · release {}",
                        py_value(&pad["level"]),
                        py_value(&pad["release"])
                    ));
                }
            }
            json!(lines.join(
                "
"
            ))
        });
        self.complete("get_pads", arguments, result).await
    }

    #[tool(description = "Change one pad in the current EP-133 project and verify the result.")]
    async fn set_pad(&self, Parameters(args): Parameters<SetPad>) -> CallToolResult {
        let pads = self.studio.lock().await.pads();
        let arguments = json!({"pad": args.pad, "sound": args.sound, "channel": args.channel,
            "mode": args.mode, "level": args.level, "attack": args.attack, "release": args.release, "pan": args.pan});
        let mut settings = json!({"sound": args.sound, "channel": args.channel, "mode": args.mode,
            "level": args.level, "attack": args.attack, "release": args.release, "pan": args.pan});
        non_null(&mut settings);
        let result = pads.set(args.pad, settings).await.map(message);
        self.complete("set_pad", arguments, result).await
    }

    #[tool(description = "Open and verify an EP-133 project from 1 to 9.")]
    async fn open_project(&self, Parameters(args): Parameters<Project>) -> CallToolResult {
        let pads = self.studio.lock().await.pads();
        let result = pads.open_project(args.project).await.map(message);
        self.complete("open_project", json!({"project": args.project}), result)
            .await
    }

    #[tool(description = "Restore the most recent pad edit.")]
    async fn undo_pad_change(&self) -> CallToolResult {
        let pads = self.studio.lock().await.pads();
        let result = pads.undo().await.map(message);
        self.complete("undo_pad_change", json!({}), result).await
    }

    #[tool(description = "List the sample packs on this computer and where they are installed.")]
    async fn list_packs(&self) -> CallToolResult {
        let packs = self.studio.lock().await.packs();
        let result = packs.listing().await.map(|items| {
            if items.is_empty() {
                return json!(format!("no packs in {}", packs.folder().display()));
            }
            json!(items
                .iter()
                .map(|pack| {
                    let shown = if pack["installed"].is_null() {
                        "not on the device".to_owned()
                    } else {
                        format!("installed in project {}", pack["installed"]["project"])
                    };
                    let songs = pack["songs"]
                        .as_array()
                        .into_iter()
                        .flatten()
                        .filter_map(Value::as_str)
                        .collect::<Vec<_>>();
                    let songs = if songs.is_empty() {
                        "none".to_owned()
                    } else {
                        songs.join(", ")
                    };
                    format!(
                        "{}: {} · {} samples, {:.1} MB · songs {songs} · {shown}",
                        py_value(&pack["name"]),
                        py_value(&pack["title"]),
                        pack["samples"],
                        pack["bytes"].as_f64().unwrap_or_default() / 1e6
                    )
                })
                .collect::<Vec<_>>()
                .join(
                    "
"
                ))
        });
        self.complete("list_packs", json!({}), result).await
    }

    #[tool(description = "Install a pack into an EP-133 project in the background.")]
    async fn install_pack(&self, Parameters(args): Parameters<InstallPack>) -> CallToolResult {
        let packs = self.studio.lock().await.packs();
        let result = packs
            .start_install(&args.name, args.project, self.studio.clone())
            .await
            .map(message);
        self.complete(
            "install_pack",
            json!({"name": args.name, "project": args.project}),
            result,
        )
        .await
    }

    #[tool(description = "Remove a pack's own sounds and clear pads still assigned to them.")]
    async fn remove_pack(&self, Parameters(args): Parameters<Name>) -> CallToolResult {
        let packs = self.studio.lock().await.packs();
        let result = packs.start_remove(&args.name).await.map(message);
        self.complete("remove_pack", json!({"name": args.name}), result)
            .await
    }

    #[tool(description = "Return the progress of a pack being installed or removed.")]
    async fn pack_status(&self) -> CallToolResult {
        let packs = self.studio.lock().await.packs();
        self.complete("pack_status", json!({}), Ok(packs.status()))
            .await
    }

    #[tool(
        description = "Upload a WAV to the EP-133 with a prior backup and checksum verification."
    )]
    async fn upload_sample(&self, Parameters(args): Parameters<UploadSample>) -> CallToolResult {
        let samples = self.studio.lock().await.samples();
        let arguments = json!({"path": args.path, "slot": args.slot, "name": args.name, "keep_stereo": args.keep_stereo});
        let result = samples
            .upload_file(args.path, args.slot, args.name, args.keep_stereo)
            .await
            .map(message);
        self.complete("upload_sample", arguments, result).await
    }

    #[tool(description = "Delete an unchanged sound uploaded by Koii Studio.")]
    async fn delete_upload(&self, Parameters(args): Parameters<Slot>) -> CallToolResult {
        let uploads = self.studio.lock().await.uploads();
        let result = uploads
            .delete(args.slot)
            .await
            .map(|message| json!(message));
        self.complete("delete_upload", json!({"slot": args.slot}), result)
            .await
    }

    #[tool(
        description = "Render and analyse a design or preset, optionally opening it in the visualiser."
    )]
    async fn design_sound(&self, Parameters(args): Parameters<DesignSound>) -> CallToolResult {
        let arguments = json!({"design": brief_design(args.design.as_ref()), "preset": args.preset, "show": args.show});
        let result = async {
            let design = self
                .studio
                .lock()
                .await
                .resolve_design(args.design, args.preset.as_deref())?;
            let (summary, design) = self.render_design(design).await?;
            if args.show {
                self.studio.lock().await.show_design(design.clone());
            }
            Ok(json!({"summary": summary, "design": design}))
        }
        .await;
        self.complete("design_sound", arguments, result).await
    }

    #[tool(
        description = "Create variations of a design, keeping the specified parameter paths fixed."
    )]
    async fn vary_sound(&self, Parameters(args): Parameters<VarySound>) -> CallToolResult {
        let arguments = json!({"design": brief_design(Some(&args.design)), "amount": args.amount,
            "locks": args.locks, "count": args.count, "seed": args.seed});
        let result = async {
            let design = self.studio.lock().await.resolve_design(Some(args.design), None)?;
            let variations = variation::vary(&design, args.amount, &args.locks.unwrap_or_default(), args.count, args.seed)?;
            if let Some(first) = variations.first() {
                self.studio.lock().await.show_design(first.clone());
            }
            let mut output = Vec::with_capacity(variations.len());
            for design in variations {
                let (summary, design) = self.render_design(design).await?;
                output.push(json!({"summary": summary.lines().next().unwrap_or_default(), "design": design}));
            }
            Ok(json!({"variations": output}))
        }.await;
        self.complete("vary_sound", arguments, result).await
    }

    #[tool(description = "Blend or crossfade the layers of two sound designs.")]
    async fn morph_sounds(&self, Parameters(args): Parameters<MorphSounds>) -> CallToolResult {
        let arguments = json!({"a": brief_design(Some(&args.a)), "b": brief_design(Some(&args.b)), "t": args.t});
        let result = async {
            let (a, b) = {
                let studio = self.studio.lock().await;
                (
                    studio.resolve_design(Some(args.a), None)?,
                    studio.resolve_design(Some(args.b), None)?,
                )
            };
            let morphed = variation::morph(&a, &b, args.t)?;
            self.studio.lock().await.show_design(morphed.clone());
            let (summary, design) = self.render_design(morphed).await?;
            Ok(json!({"summary": summary, "design": design}))
        }
        .await;
        self.complete("morph_sounds", arguments, result).await
    }

    #[tool(description = "Render and upload a sound design with the device instrument settings.")]
    async fn upload_design(&self, Parameters(args): Parameters<UploadDesign>) -> CallToolResult {
        let arguments = json!({"design": brief_design(Some(&args.design)), "slot": args.slot});
        let result = async {
            let (design, uploads) = {
                let studio = self.studio.lock().await;
                (
                    studio.resolve_design(Some(args.design), None)?,
                    studio.uploads(),
                )
            };
            uploads
                .send(UploadInput::Design(design), args.slot, None)
                .await
                .map(message)
        }
        .await;
        self.complete("upload_design", arguments, result).await
    }

    #[tool(
        description = "Change playback, envelope, level or tempo of one of Koii Studio's uploads."
    )]
    async fn change_sound_settings(
        &self,
        Parameters(args): Parameters<ChangeSound>,
    ) -> CallToolResult {
        let arguments = json!({"slot": args.slot, "playmode": args.playmode, "attack": args.attack,
            "release": args.release, "amplitude": args.amplitude, "bpm": args.bpm, "bars": args.bars});
        let result = async {
            let mut instrument = json!({"playmode": args.playmode, "attack": args.attack, "release": args.release, "amplitude": args.amplitude});
            non_null(&mut instrument);
            if let Some(bpm) = args.bpm {
                instrument["tempo"] = json!(if bpm == 0.0 { "off" } else { "bpm" });
                if bpm != 0.0 {
                    instrument["bpm"] = json!(bpm);
                    instrument["bars"] = json!(args.bars.filter(|&bars| bars != 0.0).unwrap_or(1.0));
                }
            }
            if instrument.as_object().is_some_and(Map::is_empty) {
                return Err(LibraryError::Input("nothing to change: give playmode, attack, release, amplitude or bpm".to_owned()));
            }
            let samples = self.studio.lock().await.samples();
            let stored = samples.change_instrument(args.slot, instrument).await?;
            let settings = ["sound.playmode", "envelope.attack", "envelope.release", "sound.amplitude",
                            "time.mode", "sound.bpm", "sound.bars"].into_iter()
                .map(|key| format!("{key} {}", py_value(&stored[key]))).collect::<Vec<_>>().join(", ");
            Ok(json!(format!("slot {} now: {settings}", args.slot)))
        }.await;
        self.complete("change_sound_settings", arguments, result)
            .await
    }

    #[tool(description = "Build a twelve-sound kit and optionally upload it in the background.")]
    async fn make_kit(&self, Parameters(args): Parameters<MakeKit>) -> CallToolResult {
        let arguments =
            json!({"style": args.style, "upload": args.upload, "first_slot": args.first_slot});
        let result = async {
            if args.upload {
                let uploads = self.studio.lock().await.uploads();
                let started = uploads
                    .start_kit(&args.style, args.first_slot, None)
                    .await?;
                Ok(json!({"message": started["message"], "first_slot": started["first"]}))
            } else {
                let kit = kit::kit(&args.style)?;
                let plan: Vec<_> = kit.iter().map(|item| json!({
                    "pad": item["pad"], "role": item["role"], "name": item["design"]["name"],
                })).collect();
                let designs: Vec<_> = kit
                    .into_iter()
                    .map(|mut item| item["design"].take())
                    .collect();
                Ok(json!({"kit": plan, "designs": designs}))
            }
        }
        .await;
        self.complete("make_kit", arguments, result).await
    }

    #[tool(description = "Return the progress of a kit or slice upload.")]
    async fn kit_status(&self) -> CallToolResult {
        let uploads = self.studio.lock().await.uploads();
        self.complete("kit_status", json!({}), Ok(uploads.status()))
            .await
    }

    #[tool(description = "Cut a source at onsets, specific times or evenly spaced points.")]
    async fn chop_source(&self, Parameters(args): Parameters<ChopSource>) -> CallToolResult {
        let arguments = json!({"source": args.source, "slices": args.slices, "starts": args.starts,
            "sensitivity": args.sensitivity, "upload": args.upload, "first_slot": args.first_slot});
        let result = async {
            let (sources, uploads, events) = {
                let studio = self.studio.lock().await;
                (studio.sources(), studio.uploads(), studio.events())
            };
            let pieces = tokio::task::spawn_blocking(move || {
                sources.chop(
                    &args.source,
                    &[],
                    args.starts.as_deref(),
                    args.slices,
                    args.sensitivity,
                )
            })
            .await
            .map_err(|error| {
                LibraryError::Internal(format!("chopping source failed: {error}"))
            })??;
            crate::web::designs_changed(&events);
            let slices: Vec<_> = pieces
                .iter()
                .map(|piece| {
                    json!({
                        "id": piece["id"], "name": piece["name"], "seconds": piece["seconds"]
                    })
                })
                .collect();
            let mut result = json!({"slices": slices});
            if args.upload {
                let ids: Vec<_> = pieces
                    .iter()
                    .filter_map(|piece| piece["id"].as_str().map(str::to_owned))
                    .collect();
                let started = uploads.start_slices(&ids, args.first_slot).await?;
                result["upload"] = started["message"].clone();
            }
            Ok(result)
        }
        .await;
        self.complete("chop_source", arguments, result).await
    }

    #[tool(
        description = "List factory sound categories or the transcribed sounds in one category."
    )]
    async fn list_factory_sounds(
        &self,
        Parameters(args): Parameters<FactorySounds>,
    ) -> CallToolResult {
        let result = kit::factory_sounds(args.category.as_deref());
        self.complete(
            "list_factory_sounds",
            json!({"category": args.category}),
            result,
        )
        .await
    }

    #[tool(
        description = "Every engine, effect and setting a design can use, with ranges, units and defaults."
    )]
    async fn sound_design_schema(&self) -> CallToolResult {
        self.invoke_with_activity("sound_design_schema", json!({}), false, |_| {
            serde_json::from_str(design::SCHEMA_JSON)
                .map(|value| pretty_json(&value))
                .map_err(|error| LibraryError::Internal(error.to_string()))
        })
        .await
    }

    #[tool(description = "Preset names by category and kit styles for the sound designer.")]
    async fn sound_presets(&self) -> CallToolResult {
        self.invoke_with_activity("sound_presets", json!({}), false, |_| {
            design::catalogue().map(|value| pretty_json(&value))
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
            studio.designs().listing().map(|value| pretty_json(&value))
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
            include_str!("../../../docs/en/NOTATION.md"),
        )]
    }

    #[prompt(description = "EP-133 MIDI facts, setup for pitched tracks, and troubleshooting.")]
    fn device_guide(&self) -> Vec<PromptMessage> {
        vec![PromptMessage::new_text(
            Role::User,
            include_str!("../../../docs/en/DEVICE.md"),
        )]
    }

    #[prompt(
        description = "How designs work: engines, modulation, effects, instrument settings, variation and recipes."
    )]
    fn sound_design_guide(&self) -> Vec<PromptMessage> {
        vec![PromptMessage::new_text(
            Role::User,
            include_str!("../../../docs/en/SOUND_DESIGN.md"),
        )]
    }

    #[prompt(description = "Start a sound design session.")]
    fn design_a_sound(&self, Parameters(args): Parameters<DesignPrompt>) -> Vec<PromptMessage> {
        let idea = args
            .idea
            .as_deref()
            .unwrap_or("a warm, dusty electric piano");
        vec![PromptMessage::new_text(Role::User, format!(
            "Let's design {idea} for my EP-133. Read the sound_design_guide, start from the closest preset with \
             design_sound, and tell me what you hear in the analysis. Change one or two things at a time, show each \
             version in the visualiser so I can listen, and offer vary_sound when we want ideas. When I'm happy, \
             upload it with upload_design and tell me which slot and how to put it on a pad."
        ))]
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

fn pretty_json(value: &Value) -> String {
    serde_json::to_string_pretty(value).expect("a JSON value is serializable")
}

fn message(value: Value) -> Value {
    value["message"].clone()
}

fn non_null(value: &mut Value) {
    if let Some(object) = value.as_object_mut() {
        object.retain(|_, value| !value.is_null());
    }
}

fn py_value(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        Value::Null => "None".to_owned(),
        _ => value.to_string(),
    }
}

fn brief_design(value: Option<&Value>) -> Value {
    match value {
        Some(Value::Object(value)) => value.get("name").map_or_else(
            || json!("{…}"),
            |name| json!(format!("design '{}'", py_value(name))),
        ),
        Some(value) => value.clone(),
        None => Value::Null,
    }
}
