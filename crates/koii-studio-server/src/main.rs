mod events;
mod factory;
mod mcp;
mod midi;
mod packs;
mod pads;
mod player;
mod samples;
mod sources;
mod studio;
mod uploads;
mod web;

use koii_studio::Library;
use rmcp::{transport::stdio, ServiceExt};
use std::io;
use std::process::{Command, Stdio};

pub fn setting(name: &str) -> Option<String> {
    [format!("KOII_STUDIO_{name}"), format!("KOII_{name}")]
        .into_iter()
        .find_map(|variable| {
            std::env::var(variable)
                .ok()
                .filter(|value| !value.is_empty())
        })
}

pub fn is_off(value: &str) -> bool {
    matches!(
        value.to_ascii_lowercase().as_str(),
        "0" | "off" | "false" | "no"
    )
}

pub fn open_browser(url: &str) -> io::Result<()> {
    let mut command = if cfg!(target_os = "macos") {
        Command::new("open")
    } else if cfg!(target_os = "windows") {
        let mut command = Command::new("rundll32");
        command.arg("url.dll,FileProtocolHandler");
        command
    } else {
        Command::new("xdg-open")
    };
    let mut child = command
        .arg(url)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()?;
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

#[derive(Default)]
struct Options {
    web: bool,
    no_browser: bool,
    no_connect: bool,
    port: Option<u16>,
}

impl Options {
    fn parse() -> Result<Option<Self>, io::Error> {
        let mut options = Self::default();
        let mut args = std::env::args().skip(1);
        let invalid = |message: String| io::Error::new(io::ErrorKind::InvalidInput, message);
        while let Some(arg) = args.next() {
            match arg.as_str() {
                "--web" => options.web = true,
                "--no-browser" => options.no_browser = true,
                "--no-connect" => options.no_connect = true,
                "--port" => {
                    options.port = Some(
                        args.next()
                            .and_then(|port| port.parse::<u16>().ok())
                            .ok_or_else(|| {
                                invalid("--port needs a number from 0 to 65535".to_owned())
                            })?,
                    );
                }
                "-h" | "--help" => {
                    println!(
                        "Usage: koii-studio-server [--web] [--port PORT] [--no-browser] [--no-connect]\n\
                        Runs MCP over stdio by default. --web starts the browser server by itself. \
                        Port 0 selects a free port."
                    );
                    return Ok(None);
                }
                _ => return Err(invalid(format!("unknown argument '{arg}'"))),
            }
        }
        Ok(Some(options))
    }
}

#[tokio::main(worker_threads = 2)]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let Some(options) = Options::parse()? else {
        return Ok(());
    };
    let port = options
        .port
        .or_else(|| {
            setting("WEB_PORT")
                .and_then(|value| value.parse::<u16>().ok())
                .filter(|port| *port != 0)
        })
        .unwrap_or(8133);
    let studio = studio::Studio::new(Library::open_default()?);
    let web = web::Web::new(port);
    if options.web {
        let url = web.start(studio.clone()).await?;
        println!("koii studio at {url} (Ctrl+C to stop)");
        if !options.no_connect {
            let mut studio = studio.lock().await;
            let channel = studio.channel();
            match studio.connect(None, channel) {
                Ok(status) => println!("{status}"),
                Err(error) => println!("not connected: {error}"),
            }
        }
        if !options.no_browser {
            open_browser(&url)?;
        }
        tokio::signal::ctrl_c().await?;
    } else {
        if !setting("WEB").is_some_and(|value| is_off(&value)) {
            if let Err(error) = web.start(studio.clone()).await {
                eprintln!("visualiser not started: {error}");
            }
        }
        mcp::Mcp::new(studio, web)
            .serve(stdio())
            .await?
            .waiting()
            .await?;
    }
    Ok(())
}
