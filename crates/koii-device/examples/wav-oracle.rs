//! Convert a fixture with the same WAV preparation code used by the Rust library.

use std::io::{self, Write};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut args = std::env::args_os().skip(1);
    let path = args.next().ok_or("expected an input WAV")?;
    let keep_stereo = args.next().is_some_and(|arg| arg == "--stereo");
    let source = std::fs::read(path)?;
    let output = koii_device::wav_for_device(&source, keep_stereo)?;
    io::stdout().lock().write_all(&output.bytes)?;
    Ok(())
}
