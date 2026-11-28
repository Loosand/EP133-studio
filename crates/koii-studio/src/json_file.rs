use crate::LibraryError;
use serde::{de::DeserializeOwned, Serialize};
use std::fs::{self, File, OpenOptions};
use std::io::{self, BufReader};
use std::path::Path;
use tempfile::Builder;

pub(crate) fn read_or_default<T: DeserializeOwned + Default>(
    path: &Path,
) -> Result<T, LibraryError> {
    let file = match File::open(path) {
        Ok(file) => file,
        Err(source) if source.kind() == io::ErrorKind::NotFound => return Ok(T::default()),
        Err(source) => return Err(LibraryError::io(path, source)),
    };
    serde_json::from_reader(BufReader::new(file)).map_err(|source| LibraryError::json(path, source))
}

pub(crate) fn update<T: Serialize, R>(
    path: &Path,
    lock_name: &str,
    read: impl FnOnce(&Path) -> Result<T, LibraryError>,
    change: impl FnOnce(&mut T) -> Result<R, LibraryError>,
) -> Result<(T, R), LibraryError> {
    update_and_then(path, lock_name, read, change, |_| Ok(()))
}

/// Apply a follow-up while holding the same lock as the persisted state change.
pub(crate) fn update_and_then<T: Serialize, R>(
    path: &Path,
    lock_name: &str,
    read: impl FnOnce(&Path) -> Result<T, LibraryError>,
    change: impl FnOnce(&mut T) -> Result<R, LibraryError>,
    persisted: impl FnOnce(&R) -> Result<(), LibraryError>,
) -> Result<(T, R), LibraryError> {
    let home = path
        .parent()
        .filter(|path| !path.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    fs::create_dir_all(home).map_err(|source| LibraryError::io(home, source))?;
    // Python does not take this lock. Close the current backend before handing off.
    let lock_path = home.join(lock_name);
    let lock = OpenOptions::new()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(&lock_path)
        .map_err(|source| LibraryError::io(&lock_path, source))?;
    lock.lock()
        .map_err(|source| LibraryError::io(&lock_path, source))?;

    let mut data = read(path)?;
    let result = change(&mut data)?;
    let mut temporary = Builder::new()
        .prefix(".studio-")
        .suffix(".json")
        .tempfile_in(home)
        .map_err(|source| LibraryError::io(home, source))?;
    serde_json::to_writer_pretty(temporary.as_file_mut(), &data)
        .map_err(|source| LibraryError::json(path, source))?;
    temporary
        .as_file()
        .sync_all()
        .map_err(|source| LibraryError::io(path, source))?;
    temporary
        .persist(path)
        .map_err(|error| LibraryError::io(path, error.error))?;
    persisted(&result)?;
    Ok((data, result))
}
