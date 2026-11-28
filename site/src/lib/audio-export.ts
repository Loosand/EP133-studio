import { createWhiteNoiseBuffer, type CustomSynthParams, scheduleVoiceOnContext } from "@/lib/browser-synth";
import { type DemoTrack, velocityFromSymbol } from "@/lib/demo-studio";

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function encodeWavFromAudioBuffer(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c]?.[i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([out], { type: "audio/wav" });
}

function stepTimesSec(totalSteps: number, bpm: number, swing: number): number[] {
  const baseSec = 60 / Math.max(40, bpm) / 4;
  const swingFactor = (swing - 50) / 50;
  const times: number[] = [];
  let cursor = 0;
  for (let i = 0; i < totalSteps; i++) {
    times.push(cursor);
    const dur = i % 2 === 0 ? baseSec * (1 + swingFactor * 0.45) : baseSec * (1 - swingFactor * 0.45);
    cursor += Math.max(0.03, dur);
  }
  return times;
}

/**
 * Renders the exact seamless loop length (trim-matched to totalSteps) into a 16-bit PCM WAV Blob.
 */
export async function renderPatternToWavBlob(
  bpm: number,
  swing: number,
  tracks: readonly DemoTrack[],
  customBuffers: Map<string, AudioBuffer>,
): Promise<Blob> {
  const sampleRate = 44100;
  const totalSteps = Math.max(16, tracks[0]?.symbols.length ?? 16);
  const times = stepTimesSec(totalSteps, bpm, swing);
  const totalDurationSec = (times[totalSteps - 1] ?? 0) + 60 / Math.max(40, bpm) / 4;
  const frameCount = Math.max(1, Math.round(totalDurationSec * sampleRate));

  const offline = new OfflineAudioContext(2, frameCount, sampleRate);
  const comp = offline.createDynamicsCompressor();
  const master = offline.createGain();
  master.gain.value = 0.85;
  master.connect(comp).connect(offline.destination);
  const noise = createWhiteNoiseBuffer(offline);

  const stepSec = 60 / Math.max(40, bpm) / 4;
  const soloed = tracks.some((t) => t.solo);
  for (const tr of tracks) {
    if (tr.muted) continue;
    if (soloed && !tr.solo) continue;
    const gain = tr.gain ?? 1;
    if (gain <= 0.01) continue;
    const customBuf = customBuffers.get(tr.pad);
    for (let s = 0; s < totalSteps; s++) {
      const sym = tr.symbols[s] ?? ".";
      const vel = velocityFromSymbol(sym);
      if (vel <= 0) continue;
      const mixVel = Math.max(1, Math.min(127, Math.round(vel * gain)));
      const start = times[s] ?? 0;
      const stepNote = tr.notes?.[s] ?? tr.note;
      const stepChord = tr.chords?.[s] ?? undefined;
      const durSteps = tr.durations?.[s] ?? undefined;
      const stepDur = durSteps ? durSteps * stepSec : undefined;
      scheduleVoiceOnContext(offline, master, noise, tr.role, mixVel, stepNote, start, customBuf, stepDur, stepChord);
    }
  }

  const rendered = await offline.startRendering();
  return encodeWavFromAudioBuffer(rendered);
}

function writeVarLen(val: number): number[] {
  const bytes: number[] = [];
  let v = Math.max(0, Math.floor(val));
  bytes.unshift(v & 0x7f);
  while ((v >>= 7) > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
  }
  return bytes;
}

const DRUM_ROLES = new Set(["kick", "snare", "clap", "rim", "hat", "openhat", "ride", "crash", "tom", "perc"]);

/**
 * Generates a Standard MIDI File (SMF Format 0) Blob directly in the browser.
 */
export function exportPatternToMidiBlob(
  bpm: number,
  swing: number,
  tracks: readonly DemoTrack[],
  patternName: string,
): Blob {
  const ppq = 480;
  const stepTicksBase = ppq / 4; // 120 ticks per 16th note
  const swingFactor = (swing - 50) / 50;
  const totalSteps = Math.max(16, tracks[0]?.symbols.length ?? 16);

  const stepTicks: number[] = [];
  let tickCursor = 0;
  for (let i = 0; i < totalSteps; i++) {
    stepTicks.push(Math.round(tickCursor));
    const d = i % 2 === 0 ? stepTicksBase * (1 + swingFactor * 0.45) : stepTicksBase * (1 - swingFactor * 0.45);
    tickCursor += d;
  }

  interface MidiEvt {
    tick: number;
    data: number[];
  }
  const events: MidiEvt[] = [];
  const mpqn = Math.round(60_000_000 / Math.max(40, bpm));
  events.push({ tick: 0, data: [0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff] });

  const nameBytes = Array.from(new TextEncoder().encode(patternName.slice(0, 32)));
  events.push({ tick: 0, data: [0xff, 0x03, nameBytes.length, ...nameBytes] });

  const soloed = tracks.some((t) => t.solo);
  for (const tr of tracks) {
    if (tr.muted) continue;
    if (soloed && !tr.solo) continue;
    const gain = tr.gain ?? 1;
    if (gain <= 0.01) continue;
    const ch = DRUM_ROLES.has(tr.role) ? 9 : 0; // MIDI ch10 (idx 9) for drums, ch1 for pitched
    const fallbackNote = Math.max(0, Math.min(127, tr.note ?? 36));
    for (let s = 0; s < totalSteps; s++) {
      const sym = tr.symbols[s] ?? ".";
      const vel = velocityFromSymbol(sym);
      if (vel <= 0) continue;
      const mixVel = Math.max(1, Math.min(127, Math.round(vel * gain)));
      const startTick = stepTicks[s] ?? s * stepTicksBase;
      const durSteps = tr.durations?.[s] ?? 1;
      const dur = Math.round(stepTicksBase * durSteps * 0.88);
      const chord = tr.chords?.[s];
      if (chord && chord.length > 0) {
        for (const cn of chord) {
          const note = Math.max(0, Math.min(127, cn));
          events.push({ tick: startTick, data: [0x90 | ch, note, mixVel] });
          events.push({ tick: startTick + dur, data: [0x80 | ch, note, 0] });
        }
      } else {
        const note = Math.max(0, Math.min(127, tr.notes?.[s] ?? fallbackNote));
        events.push({ tick: startTick, data: [0x90 | ch, note, mixVel] });
        events.push({ tick: startTick + dur, data: [0x80 | ch, note, 0] });
      }
    }
  }

  events.sort((a, b) => a.tick - b.tick);

  const trackBytes: number[] = [];
  let prevTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - prevTick);
    prevTick = ev.tick;
    trackBytes.push(...writeVarLen(delta), ...ev.data);
  }
  trackBytes.push(0x00, 0xff, 0x2f, 0x00); // End of track

  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x00, // Format 0
    0x00, 0x01, // 1 track
    (ppq >> 8) & 0xff,
    ppq & 0xff,
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (trackBytes.length >> 24) & 0xff,
    (trackBytes.length >> 16) & 0xff,
    (trackBytes.length >> 8) & 0xff,
    trackBytes.length & 0xff,
  ];

  return new Blob([new Uint8Array([...header, ...trackBytes])], { type: "audio/midi" });
}

export function generateWebAudioSfxSnippet({ engine, pitchHz, decay, cutoff, drive }: CustomSynthParams): string {
  const dec = Number(decay.toFixed(2));
  const drv = Number(drive.toFixed(2));
  if (engine === "Noise") {
    return `export function playSfx(ctx = new AudioContext()) {
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * ${dec});
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(${Math.round(cutoff * 0.7)}, t);
  filter.Q.value = ${(1 + drv * 4.5).toFixed(2)};
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(${Math.min(0.9, 0.55 + drv * 0.3).toFixed(2)}, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + ${dec});
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}`;
  }

  const oscType = engine === "Pluck" ? "triangle" : engine === "FM" ? "sine" : "sawtooth";
  const endHz = engine === "Analog" ? Math.max(32, Math.round(pitchHz * 0.55)) : pitchHz;
  return `export function playSfx(ctx = new AudioContext()) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = "${oscType}";
  osc.frequency.setValueAtTime(${Math.round(pitchHz * (engine === "Analog" ? 1.45 : 1))}, t);
  osc.frequency.exponentialRampToValueAtTime(${endHz}, t + ${Math.min(dec, 0.14).toFixed(2)});
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(${cutoff}, t);
  filter.Q.value = ${(1 + drv * 4.5).toFixed(2)};
  gain.gain.setValueAtTime(0.65, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + ${dec});
  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + ${(dec + 0.04).toFixed(2)});
}`;
}
