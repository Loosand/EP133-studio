//! Persistent Studio state shared by the local Web and MCP interfaces.

pub mod design;
mod design_store;
mod json_file;
pub mod kit;
mod library;
mod source_index;
pub mod synth;
pub mod variation;

pub use library::{tempo_override, Entry, Library, LibraryError, SavedPattern, SavedSong};

pub use design_store::DesignStore;

pub use source_index::SourceIndex;
