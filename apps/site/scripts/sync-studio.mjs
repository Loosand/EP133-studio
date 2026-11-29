import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const siteDir = path.resolve(import.meta.dirname, "..");
const repoDir = path.resolve(siteDir, "../..");
const studioBrowserDist = path.join(repoDir, "apps/studio/dist-browser");
const targetDir = path.join(siteDir, "public/studio");

if (process.env.SYNC_STUDIO_SKIP_BUILD !== "1") {
  execFileSync("pnpm", ["--filter", "@ep133/studio", "build:browser"], {
    cwd: repoDir,
    stdio: "inherit",
    env: {
      ...process.env,
      STUDIO_BASE: "/studio/",
    },
  });
}

if (!fs.existsSync(path.join(studioBrowserDist, "index.html"))) {
  throw new Error(`Missing browser build at ${studioBrowserDist}`);
}

fs.rmSync(targetDir, { recursive: true, force: true });
fs.mkdirSync(path.dirname(targetDir), { recursive: true });
fs.cpSync(studioBrowserDist, targetDir, { recursive: true });
console.log(`Synced pure-browser Studio bundle -> ${path.relative(repoDir, targetDir)}`);
