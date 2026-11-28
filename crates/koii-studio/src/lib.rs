//! Persistent Studio state shared by the local Web and MCP interfaces.

pub mod design;
mod design_store;
mod json_file;
mod library;
pub mod synth;

pub use library::{tempo_override, Entry, Library, LibraryError, SavedPattern, SavedSong};

pub use design_store::DesignStore;
