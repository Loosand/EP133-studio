use std::env;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};

fn collect(root: &Path, folder: &Path, assets: &mut Vec<(String, PathBuf)>) -> io::Result<()> {
    for item in fs::read_dir(folder)? {
        let item = item?;
        let path = item.path();
        let kind = item.file_type()?;
        if kind.is_dir() {
            collect(root, &path, assets)?;
        } else if kind.is_file() {
            let name = path.strip_prefix(root).map_err(io::Error::other)?;
            let name = name
                .to_string_lossy()
                .replace(std::path::MAIN_SEPARATOR, "/");
            assets.push((name, path));
        }
    }
    Ok(())
}

fn main() -> io::Result<()> {
    let out =
        env::var_os("OUT_DIR").ok_or_else(|| io::Error::other("missing Cargo output directory"))?;
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../web/dist");
    println!("cargo:rerun-if-changed={}", root.display());
    let mut assets = Vec::new();
    if root.join("index.html").is_file() {
        collect(&root, &root, &mut assets)?;
        assets.sort_unstable_by(|a, b| a.0.cmp(&b.0));
    }
    let mut output = fs::File::create(Path::new(&out).join("workbench.rs"))?;
    writeln!(output, "static WORKBENCH_ASSETS: &[(&str, &[u8])] = &[")?;
    for (name, path) in assets {
        writeln!(
            output,
            "({name:?}, include_bytes!({:?})),",
            path.canonicalize()?
        )?;
    }
    writeln!(output, "];")
}
