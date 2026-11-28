use crate::studio::{SharedStudio, Studio};
use crate::web::Web;
use koii_studio::LibraryError;
use rmcp::{
    handler::server::{router::tool::ToolRouter, wrapper::Parameters},
    model::{CallToolResult, ContentBlock, Implementation, ServerCapabilities, ServerConfig},
    schemars, tool, tool_handler, tool_router, ServerHandler,
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize, schemars::JsonSchema)]
struct Check {
    text: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct Name {
    name: String,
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

fn open_by_default() -> bool {
    true
}

#[derive(Clone)]
pub struct Mcp {
    studio: SharedStudio,
    web: Web,
    tool_router: ToolRouter<Self>,
}

impl Mcp {
    pub fn new(studio: SharedStudio, web: Web) -> Self {
        Self {
            studio,
            web,
            tool_router: Self::tool_router(),
        }
    }

    async fn invoke(
        &self,
        name: &str,
        args: Value,
        action: impl FnOnce(&mut Studio) -> Result<String, LibraryError>,
    ) -> CallToolResult {
        let mut studio = self.studio.lock().await;
        let result = action(&mut studio);
        studio.activity(
            "claude",
            name,
            args,
            result.as_ref().map(|text| Some(text.as_str())),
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
impl ServerHandler for Mcp {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().build())
            .with_server_info(Implementation::new("koii-studio", env!("CARGO_PKG_VERSION")))
            .with_instructions("This Koii Studio backend provides pattern notation, saved arrangements and MIDI or MusicXML export.")
    }
}

#[tool_router]
impl Mcp {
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
