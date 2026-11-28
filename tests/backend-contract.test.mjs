import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

const fixture = await readJson(new URL("./fixtures/backend_contract.json", import.meta.url));
const catalog = await readJson(
  new URL("../crates/koii-studio-server/assets/mcp-catalog.json", import.meta.url),
);
const pattern = fixture.library.patterns.Verse.text;
const binary = process.env.KOII_STUDIO_TEST_SERVER
  ? resolve(process.env.KOII_STUDIO_TEST_SERVER)
  : fileURLToPath(new URL(
    process.platform === "win32"
      ? "../target/debug/koii-studio-server.exe"
      : "../target/debug/koii-studio-server",
    import.meta.url,
  ));

async function withServer(t, run, { standalone = false, legacy = false, home } = {}) {
  const temporary = home ?? await mkdtemp(join(tmpdir(), "koii-contract-"));
  const args = standalone ? ["--web", "--no-browser", "--no-connect"] : [];
  const child = spawn(binary, [...args, "--port", "0"], {
    cwd: temporary,
    env: {
      ...process.env,
      HOME: temporary,
      KOII_STUDIO_HOME: temporary,
      KOII_STUDIO_WEB: "on",
      KOII_STUDIO_LEGACY_UI: legacy ? "on" : "off",
      KOII_STUDIO_NEW_UI: "on",
      PATH: "",
    },
    stdio: ["pipe", "pipe", "inherit"],
  });
  const output = createInterface({ input: child.stdout, crlfDelay: Infinity });
  const lines = output[Symbol.asyncIterator]();
  const closed = once(child, "close");
  function stop() {
    child.kill();
  }
  t.signal.addEventListener("abort", stop, { once: true });
  let id = 0;

  async function nextLine() {
    const { value, done } = await lines.next();
    assert.ok(!done, "Server exited before sending a response");
    return value;
  }

  function send(message) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
  }

  async function mcp(method, params) {
    send({ id: ++id, method, params });
    const response = JSON.parse(await nextLine());
    assert.equal(response.id, id);
    assert.ok(response.result, JSON.stringify(response));
    return response.result;
  }

  async function tool(name, args = {}) {
    const response = await mcp("tools/call", { name, arguments: args });
    assert.ok(!response.isError, JSON.stringify(response.content));
    assert.equal(response.content.length, 1);
    assert.equal(response.content[0].type, "text");
    return response.content[0].text;
  }

  try {
    let address;
    if (standalone) {
      address = await nextLine();
    } else {
      const initialized = await mcp("initialize", {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "backend-contract", version: "1" },
      });
      assert.equal(initialized.serverInfo.name, "koii-studio");
      send({ method: "notifications/initialized" });
      address = await tool("status");
    }
    const base = address.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    assert.ok(base, address);
    const get = (path) => fetch(new URL(path, base), { signal: t.signal });
    const post = (operation, body, headers = { "X-Koii-Studio": "1" }) =>
      fetch(new URL("/api/" + operation, base), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: t.signal,
      });
    async function result(response) {
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const payload = await response.json();
      assert.equal(payload.ok, true);
      return payload.result;
    }
    await run({
      base, mcp, tool, get, post,
      command: async (operation, body = {}) => result(await post(operation, body)),
      state: async () => result(await get("/api/state")),
    });
  } finally {
    t.signal.removeEventListener("abort", stop);
    output.close();
    stop();
    try {
      await closed;
    } finally {
      if (!home) await rm(temporary, { recursive: true, force: true });
    }
  }
}

test("MCP exposes the published catalog and notation diagnostics", { timeout: 10000 }, async (t) => {
  await withServer(t, async ({ base, mcp, tool }) => {
    const byName = (items) => Object.fromEntries(items.map((item) => [item.name, item]));
    const { tools } = await mcp("tools/list");
    const { prompts } = await mcp("prompts/list");
    assert.deepEqual(byName(tools), byName(catalog.tools));
    assert.deepEqual(byName(prompts), byName(catalog.prompts));
    assert.equal(await tool("open_visualiser", { open_browser: false }), "visualiser at " + base);
    const prompt = await mcp("prompts/get", {
      name: "make_a_beat",
      arguments: { style: "swing", bpm: "96" },
    });
    assert.match(prompt.messages[0].content.text, /a swing beat at around 96 BPM/);
    const checked = await mcp("tools/call", { name: "check_pattern", arguments: { text: pattern } });
    assert.equal(checked.content[0].text,
      "OK\n4 steps of 1/16 (1 beats) · 120 BPM · swing 60%\n" +
      "  kick  A. (36)    X..o\n  bass  ch2        .x-.   C1+Eb1");
    assert.deepEqual(checked.structuredContent, { result: checked.content[0].text });
    assert.equal((await mcp("tools/call", { name: "check_pattern", arguments: {} })).isError, true);
  });
});

test("standalone workbench serves the frontend and exports the same score", { timeout: 10000 }, async (t) => {
  await withServer(t, async ({ get, post, command }) => {
    const page = await get("/");
    assert.equal(page.status, 200);
    const bundle = (await page.text()).match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
    assert.ok(bundle, "Build web/dist before running the workbench contract");
    const script = await get(bundle);
    assert.equal(script.status, 200);
    assert.match(script.headers.get("content-type"), /javascript/);
    await script.arrayBuffer();

    const parsed = await command("check", { text: pattern });
    assert.equal(parsed.swing, 60);
    assert.deepEqual(parsed.tracks[1].midi_notes, [[24, 27]]);
    const pitched = parsed.score.staves[1].bars[0].find((item) => !item.rest);
    assert.deepEqual([pitched.start, pitched.length], [0.25, 0.5]);
    const invalid = await post("check", { text: "kick: x.v.\nhat: x0.." });
    assert.equal(invalid.status, 400);
    assert.deepEqual((await invalid.json()).issues.map(({ line, column }) => [line, column]), [[1, 9], [2, 7]]);
    const missingHeader = await post("stop", {}, {});
    assert.equal(missingHeader.status, 403);

    const query = new URLSearchParams({ what: pattern });
    const midi = await get("/api/midi?" + query);
    assert.equal(midi.headers.get("content-disposition"), 'attachment; filename="pattern.mid"');
    assert.equal(Buffer.from(await midi.arrayBuffer()).toString("base64"), fixture.midi);
    const xml = await get("/api/musicxml?" + query);
    assert.equal(xml.headers.get("content-type"), "application/vnd.recordare.musicxml+xml");
    const score = await xml.text();
    assert.match(score, /<score-partwise/);
    assert.match(score, /<part-name>drums<\/part-name>/);
    assert.match(score, /<part-name>bass<\/part-name>/);
    assert.match(score, /<chord\s*\/>/);
  }, { standalone: true });
});

test("legacy workbench loads through the Rust server", { timeout: 10000 }, async (t) => {
  await withServer(t, async ({ get, state }) => {
    const page = await get("/");
    assert.equal(page.status, 200);
    assert.match(await page.text(), /src="app\.js"/);
    const script = await get("/app.js");
    assert.equal(script.status, 200);
    assert.match(await script.text(), /import /);
    assert.equal((await state()).connection.connected, false);
  }, { standalone: true, legacy: true });
});

async function* eventLines(response) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let partial = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      const lines = (partial + value).split("\n");
      partial = lines.pop();
      yield* lines;
    }
  } finally {
    await reader.cancel();
  }
}

test("MCP and HTTP share playback state and stream note releases", { timeout: 10000 }, async (t) => {
  await withServer(t, async ({ get, tool, command, state }) => {
    const response = await get("/api/events");
    assert.match(response.headers.get("content-type"), /^text\/event-stream/);
    const events = eventLines(response);
    try {
      assert.equal((await events.next()).value, "retry: 1000");
      await tool("connect", { port: "simulator", channel: 5 });
      assert.deepEqual((await state()).connection, {
        connected: true, port: "Browser simulator", channel: 5, simulated: true, listening: false,
      });
      await command("play", { what: "@bpm 300\nkick: x.x." });
      const playback = [];
      for await (const line of events) {
        if (!line.startsWith("data:")) continue;
        const event = JSON.parse(line.slice(5));
        if (["pass", "note", "stopped"].includes(event.type)) playback.push(event);
        if (event.type === "stopped") break;
      }
      assert.deepEqual(playback.map(({ type }) => type), ["pass", "note", "note", "note", "note", "stopped"]);
      assert.deepEqual(playback.slice(1, -1).map(({ on, note, channel, velocity }) =>
        [on, note, channel, velocity]), [
        [true, 36, 5, 100], [false, 36, 5, 0], [true, 36, 5, 100], [false, 36, 5, 0],
      ]);
      assert.equal((await state()).pass, null);
      assert.match(await tool("status"), /channel 5/);
    } finally {
      await events.return();
    }
  });
});

test("immediate loop replacement releases active notes before stopping", { timeout: 10000 }, async (t) => {
  await withServer(t, async ({ get, tool, command, state }) => {
    await tool("connect", { port: "simulator" });
    await command("save_pattern", { name: "Verse", text: "@bpm 60\n@grid 1/4\nkick: x---" });
    await command("save_pattern", { name: "Fill", text: "@bpm 60\n@grid 1/4\nsnare: x---" });
    const events = eventLines(await get("/api/events"));
    async function through(matches) {
      const seen = [];
      while (true) {
        const { done, value } = await events.next();
        assert.ok(!done, "Playback stream ended before the expected event");
        if (!value.startsWith("data:")) continue;
        const event = JSON.parse(value.slice(5));
        seen.push(event);
        if (matches(event)) return seen;
      }
    }
    const note = (event, number, on) => event.type === "note" && event.note === number && event.on === on;
    try {
      assert.equal((await events.next()).value, "retry: 1000");
      await tool("play", { what: "Verse", loop: true });
      await through((event) => note(event, 36, true));
      await command("play", { what: "Fill", loop: true, now: true });
      const switched = await through((event) => note(event, 39, true));
      assert.ok(switched.some((event) => note(event, 36, false)));
      assert.equal(await tool("stop"), "stopped");
      const stopped = await through((event) => event.type === "stopped");
      assert.ok(stopped.some((event) => note(event, 39, false)));
      assert.equal((await state()).pass, null);
    } finally {
      await events.return();
    }
  });
});

test("existing v1 libraries survive edits and restart", { timeout: 10000 }, async (t) => {
  const home = await mkdtemp(join(tmpdir(), "koii-library-"));
  try {
    const path = join(home, "library.json");
    await writeFile(path, JSON.stringify(fixture.library));
    await withServer(t, async ({ command, tool, state }) => {
      const library = (await state()).library;
      assert.equal(library.patterns[0].text, pattern);
      const original = await command("arrangement", { arrangement: "original" });
      assert.deepEqual(original.sections.map(({ bpm }) => bpm), [140]);
      assert.deepEqual(original.order, [0, 0]);
      await command("save_pattern", { name: "Fill", text: "@bpm 150\nsnare: xxxx" });
      await tool("save_song", { name: "Beat", arrangement: "verse x2, fill" });
      assert.deepEqual((await command("arrangement", { arrangement: "beat" })).order, [0, 0, 1]);
    }, { home });
    const saved = await readJson(path);
    assert.equal(saved.version, 1);
    assert.deepEqual(saved.aliases, fixture.library.aliases);
    assert.deepEqual(saved.songs.Original, fixture.library.songs.Original);
    await withServer(t, async ({ tool, state }) => {
      assert.match(await tool("show", { name: "FILL" }), /snare: xxxx/);
      assert.ok((await state()).library.songs.some((song) =>
        song.name === "Beat" && song.arrangement === "verse x2, fill"));
    }, { home });
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("factory presets retain their WAV format and audio levels", { timeout: 90000 }, async (t) => {
  await withServer(t, async ({ command }) => {
    const { presets } = await command("design_schema");
    assert.deepEqual(Object.values(presets).flat().sort(), Object.keys(fixture.presets).sort());
    for (const [name, baseline] of Object.entries(fixture.presets)) {
      const design = await command("design_preset", { name });
      const { analysis, wav } = await command("design_preview", { design, similar: false });
      const bytes = Buffer.from(wav, "base64");
      assert.equal(bytes.toString("ascii", 0, 4), "RIFF", name);
      assert.equal(bytes.toString("ascii", 8, 12), "WAVE", name);
      assert.equal(bytes.readUInt16LE(22), baseline.channels, name);
      assert.equal(bytes.readUInt32LE(24), 46875, name);
      assert.equal(bytes.readUInt16LE(34), 16, name);
      assert.equal(analysis.seconds, baseline.seconds, name);
      for (const level of ["peak_db", "rms_db", "lufs"]) {
        assert.ok(Math.abs(analysis[level] - baseline[level]) < 0.05, name + " " + level);
      }
      assert.ok(Math.abs(analysis.pitch.confidence - baseline.pitch.confidence) < 0.001, name);
      if (baseline.pitch.frequency === null) {
        assert.equal(analysis.pitch.frequency, null, name);
      } else {
        assert.equal(analysis.pitch.name, baseline.pitch.name, name);
        const cents = 1200 * Math.log2(analysis.pitch.frequency / baseline.pitch.frequency);
        assert.ok(Math.abs(cents) < 5, name + " pitch");
      }
    }
  });
});

function sineWave(sampleRate) {
  const pcm = Buffer.alloc(sampleRate * 2);
  for (let frame = 0; frame < sampleRate; frame++) {
    pcm.writeInt16LE(Math.round(12000 * Math.sin(2 * Math.PI * 440 * frame / sampleRate)), frame * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.write("WAVEfmt ", 8);
  header.write("data", 36);
  header.writeUInt32LE(header.length + pcm.length - 8, 4);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]).toString("base64");
}

test("sample import, edit and chop preserve the original source", { timeout: 15000 }, async (t) => {
  await withServer(t, async ({ command, post }) => {
    const wav = sineWave(44100);
    const source = await command("source_add", { wav, name: "Tape", origin: "file" });
    assert.equal(source.seconds, 1);
    const id = source.id;
    const original = await command("source_get", { id });
    assert.equal(Buffer.from(original.wav, "base64").readUInt32LE(24), 46875);
    const edits = [{ op: "trim", start: 0.1, end: 0.7 }, { op: "reverse" }, { op: "gain", db: -3 }];
    const edited = await command("source_save_edit", { id, edits });
    assert.equal(edited.seconds, 0.6);
    assert.notEqual(edited.id, id);
    const pieces = await command("source_chop", { id, edits, slices: 3 });
    assert.equal(pieces.length, 3);
    assert.ok(pieces.every((piece) => piece.origin === "slice" && piece.from === id));

    const preview = await command("source_get", { id, edits: [{ op: "stretch", factor: 1.25 }] });
    assert.ok(Math.abs(preview.analysis.seconds - 1.25) < 0.025);
    const bounce = await command("bounce_save", { wav, name: "Bar", bars: 0.5, bpm: 180, latency: 0.068 });
    assert.equal(bounce.origin, "bounce");
    assert.equal(bounce.seconds, 0.667);
    const renamed = await command("source_rename", { id, name: "气氛 🎹" });
    assert.equal(renamed.name, "气氛 🎹");
    assert.equal((await command("source_get", { id })).wav, original.wav);
    await command("source_delete", { id });
    const missing = await post("source_get", { id });
    assert.equal(missing.status, 400);
    assert.equal((await missing.json()).error, "no source '" + id + "'");
  });
});
