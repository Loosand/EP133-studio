#![cfg(feature = "fs")]

use koii_studio::{Library, LibraryError};
use std::fs;
use std::sync::{Arc, Barrier};

#[test]
fn concurrent_rust_writers_preserve_each_saved_pattern() {
    let home = tempfile::tempdir().unwrap();
    let workers = 8;
    let ready = Arc::new(Barrier::new(workers));
    std::thread::scope(|scope| {
        for number in 0..workers {
            let ready = ready.clone();
            let home = home.path();
            scope.spawn(move || {
                let mut library = Library::open(home).unwrap();
                ready.wait();
                library
                    .save_pattern(&format!("pattern-{number}"), "kick: x...")
                    .unwrap();
            });
        }
    });
    let library = Library::open(home.path()).unwrap();
    assert_eq!(library.patterns().len(), workers);
}

#[test]
fn failed_change_keeps_the_saved_data_and_in_memory_snapshot() {
    let home = tempfile::tempdir().unwrap();
    let mut library = Library::open(home.path()).unwrap();
    library.save_pattern("Verse", "kick: x...").unwrap();
    let before = fs::read(library.path()).unwrap();
    assert!(matches!(
        library.save_pattern("Verse", "kick: ?"),
        Err(LibraryError::Notation(_))
    ));
    assert_eq!(fs::read(library.path()).unwrap(), before);
    assert_eq!(library.patterns()["Verse"].text, "kick: x...");
}

#[test]
fn refuses_to_overwrite_a_newer_library_format() {
    let home = tempfile::tempdir().unwrap();
    let path = home.path().join("library.json");
    let mut library = Library::open(home.path()).unwrap();
    let newer = br#"{"version": 2, "patterns": {}, "songs": {}, "aliases": {}}"#;
    fs::write(&path, newer).unwrap();
    let error = library.save_pattern("Verse", "kick: x...").unwrap_err();
    assert_eq!(error.to_string(), "unsupported library version 2");
    assert_eq!(fs::read(path).unwrap(), newer);
    assert!(library.patterns().is_empty());
}
