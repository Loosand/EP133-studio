import { backup_wav_crc, checksum } from "./generated/koii_wasm.js";
import type { BackupFile } from "./messages";

interface Entry {
  file: string;
  bytes: number;
  crc: number;
}

export interface BackupChecksums {
  samples: ReadonlyMap<number, Pick<Entry, "bytes" | "crc">>;
  projects: ReadonlyMap<number, Pick<Entry, "bytes" | "crc">>;
}

function toCrc(value: unknown): number | null {
  if (typeof value === "string" && /^\d+$/.test(value)) value = Number(value);
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
    ? value
    : null;
}

export { toCrc };

function entryOf(value: unknown): Entry {
  if (!value || typeof value !== "object") throw new Error("Invalid backup manifest entry");
  const entry = value as Partial<Entry>;
  const crc = toCrc(entry.crc);
  if (
    typeof entry.file !== "string" ||
    !entry.file ||
    /[/\\]/.test(entry.file) ||
    entry.file === "." ||
    entry.file === ".." ||
    typeof entry.bytes !== "number" ||
    !Number.isSafeInteger(entry.bytes) ||
    entry.bytes < 0 ||
    entry.bytes > 128 * 1024 * 1024 ||
    crc === null
  )
    throw new Error("A backup entry is missing its path, byte count, or checksum");
  return { file: entry.file, bytes: entry.bytes, crc };
}

function idOf(value: unknown, min: number, max: number) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new Error("Invalid device ID in backup manifest");
  }
  return value;
}

export async function verifyBackupFiles(files: BackupFile[], signal: AbortSignal) {
  const manifestFile = files.find(({ path }) => /^[^/]+\/manifest\.json$/.test(path));
  if (!manifestFile || manifestFile.file.size > 4 * 1024 * 1024) {
    throw new Error("Select the complete Studio backup folder containing manifest.json");
  }
  const root = manifestFile.path.split("/")[0];
  const byPath = new Map(files.map(({ path, file }) => [path, file]));
  const manifest = JSON.parse(await manifestFile.file.text());
  if (
    manifest?.format !== 1 ||
    manifest.device !== "EP-133" ||
    manifest.complete !== true ||
    !Array.isArray(manifest.sounds) ||
    !Array.isArray(manifest.projects)
  )
    throw new Error("The backup must be a complete Studio EP-133 backup");

  const samples = new Map<number, Entry & { data: File }>();
  for (const row of manifest.sounds) {
    signal.throwIfAborted();
    const sample = entryOf(row);
    const id = idOf(row.slot, 1, 999);
    const file = byPath.get(`${root}/sounds/${sample.file}`);
    if (
      samples.has(id) ||
      !file ||
      file.size !== sample.bytes + 44 ||
      backup_wav_crc(new Uint8Array(await file.arrayBuffer()), sample.bytes) !== sample.crc
    )
      throw new Error(`Backup audio failed checksum verification at slot ${id}`);
    samples.set(id, { ...sample, data: file });
  }

  const projects = new Map<number, Entry>();
  for (const row of manifest.projects) {
    signal.throwIfAborted();
    const entry = entryOf(row);
    const id = idOf(row.id, 1, 65535);
    const file = byPath.get(`${root}/projects/${entry.file}`);
    if (
      projects.has(id) ||
      !file ||
      file.size !== entry.bytes ||
      checksum(new Uint8Array(await file.arrayBuffer())) !== entry.crc
    )
      throw new Error(`Backup project failed checksum verification at node ${id}`);
    projects.set(id, entry);
  }
  signal.throwIfAborted();
  return { samples, projects };
}
