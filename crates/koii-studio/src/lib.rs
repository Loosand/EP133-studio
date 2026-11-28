//! Persistent Studio state shared by the local Web and MCP interfaces.

mod library;

pub use library::{Entry, Library, LibraryError, SavedPattern, SavedSong};
