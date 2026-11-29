import { existsSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";

const workspace = resolve(import.meta.dirname, "../../..");
const target = join(workspace, "target");
const generated = resolve(import.meta.dirname, "../src/api/ep133/generated");
const executable = process.platform === "win32" ? "wasm-bindgen.exe" : "wasm-bindgen";
const localBindgen = join(target, "koii-wasm-tools", "bin", executable);
const bindgen = process.env.KOII_WASM_BINDGEN ?? (existsSync(localBindgen) ? localBindgen : executable);

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: workspace,
    stdio: "inherit",
    env: { ...process.env, CARGO_TARGET_DIR: target },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("cargo", ["build", "--locked", "--release", "-p", "koii-wasm", "--target", "wasm32-unknown-unknown"]);
mkdirSync(generated, { recursive: true });
try {
  run(bindgen, [
    "--target", "web", "--out-dir", generated,
    join(target, "wasm32-unknown-unknown", "release", "koii_wasm.wasm"),
  ]);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  console.error("Install the matching CLI: cargo install --locked --version 0.2.130 --root target/koii-wasm-tools wasm-bindgen-cli");
  process.exit(1);
}
