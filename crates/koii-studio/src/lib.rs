//! Studio domain logic and optional native persistence.

pub mod design;
#[cfg(feature = "fs")]
mod design_store;
#[cfg(feature = "fs")]
mod json_file;
pub mod kit;
mod library;
#[cfg(feature = "fs")]
mod source_index;
pub mod synth;
pub mod variation;

#[cfg(feature = "fs")]
pub use library::Library;
pub use library::{Entry, LibraryData, LibraryError, SavedPattern, SavedSong, tempo_override};

#[cfg(feature = "fs")]
pub use design_store::DesignStore;

#[cfg(feature = "fs")]
pub use source_index::SourceIndex;
