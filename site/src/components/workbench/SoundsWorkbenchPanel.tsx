"use client";

import { PlayIcon, ShuffleIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { type CustomSynthEngine, getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";
import { demoBus } from "@/lib/demo-studio";
import { DEFAULT_PAD_KIT, PAD_ROWS } from "@/lib/ep133-device";

const ENGINES: readonly CustomSynthEngine[] = ["Analog", "FM", "Noise", "Pluck"];

const PRESETS_BY_ENGINE: Record<CustomSynthEngine, { pitchHz: number; decay: number; cutoff: number; drive: number }> = {
  Analog: { pitchHz: 110, decay: 0.34, cutoff: 1800, drive: 0.35 },
  FM: { pitchHz: 240, decay: 0.42, cutoff: 4200, drive: 0.55 },
  Noise: { pitchHz: 800, decay: 0.22, cutoff: 3400, drive: 0.45 },
  Pluck: { pitchHz: 330, decay: 0.28, cutoff: 5200, drive: 0.2 },
};

export function SoundsWorkbenchPanel({ locale, isGuide }: { locale: Locale; isGuide: boolean }) {
  const [selectedPad, setSelectedPad] = useState("A.");
  const [engine, setEngine] = useState<CustomSynthEngine>("Analog");
  const [pitchHz, setPitchHz] = useState(110);
  const [decay, setDecay] = useState(0.34);
  const [cutoff, setCutoff] = useState(1800);
  const [drive, setDrive] = useState(0.35);

  const auditionCustom = (overrides?: Partial<{ engine: CustomSynthEngine; pitchHz: number; decay: number; cutoff: number; drive: number }>) => {
    const nextEngine = overrides?.engine ?? engine;
    const nextPitch = overrides?.pitchHz ?? pitchHz;
    const nextDecay = overrides?.decay ?? decay;
    const nextCutoff = overrides?.cutoff ?? cutoff;
    const nextDrive = overrides?.drive ?? drive;
    getDemoSynth().triggerCustomSynth({
      engine: nextEngine,
      pitchHz: nextPitch,
      decay: nextDecay,
      cutoff: nextCutoff,
      drive: nextDrive,
      velocity: 115,
    });
  };

  const handleVary = () => {
    const pick = ENGINES[Math.floor(Math.random() * ENGINES.length)] ?? "Analog";
    const nextPitch = Math.round(55 + Math.random() * 520);
    const nextDecay = Number((0.08 + Math.random() * 0.55).toFixed(2));
    const nextCutoff = Math.round(600 + Math.random() * 6800);
    const nextDrive = Number((0.1 + Math.random() * 0.75).toFixed(2));
    setEngine(pick);
    setPitchHz(nextPitch);
    setDecay(nextDecay);
    setCutoff(nextCutoff);
    setDrive(nextDrive);
    auditionCustom({ engine: pick, pitchHz: nextPitch, decay: nextDecay, cutoff: nextCutoff, drive: nextDrive });
  };

  // Generate dynamic SVG waveform + ADSR curve points
  const { wavePath, envPath } = useMemo(() => {
    const width = 420;
    const height = 100;
    const mid = height / 2;
    const cycles = Math.max(2, Math.min(18, pitchHz / 45));
    const wavePts: string[] = [];
    const envPts: string[] = [`0,${height - 8}`];

    for (let i = 0; i <= 84; i++) {
      const t = i / 84;
      const env = Math.exp(-t * (1.5 / Math.max(0.08, decay)));
      const phase = t * Math.PI * 2 * cycles;
      let sample = 0;
      if (engine === "FM") {
        sample = Math.sin(phase + Math.sin(phase * 1.5) * (1 + drive * 3));
      } else if (engine === "Noise") {
        sample = Math.sin(phase * 3.7) * 0.5 + Math.cos(phase * 7.3) * 0.5;
      } else if (engine === "Pluck") {
        sample = 2 * Math.abs(2 * ((t * cycles) % 1) - 1) - 1;
      } else {
        sample = Math.tanh(Math.sin(phase) * (1 + drive * 3));
      }
      const x = ((i / 84) * width).toFixed(1);
      const y = (mid - sample * env * 38).toFixed(1);
      const ey = (height - 8 - env * 74).toFixed(1);
      wavePts.push(`${i === 0 ? "M" : "L"}${x},${y}`);
      envPts.push(`L${x},${ey}`);
    }

    return { wavePath: wavePts.join(" "), envPath: `M${envPts.join(" ")}` };
  }, [decay, drive, engine, pitchHz]);

  return (
    <div className="space-y-3">
      {isGuide ? (
        <div className="rounded-[3px] border-[1.5px] border-te-ink bg-te-orange-soft/75 px-3 py-1.5 text-xs text-te-ink">
          {locale === "zh-CN"
            ? "音色设计台：左侧点选打击垫试听机内槽位；右侧实时塑形 46.875 kHz 合成引擎、拖动参数或点「Vary 随机灵感」直接发声！"
            : "Sound Designer: Click pads on the left to inspect slots, or tweak Analog/FM/Noise/Pluck synthesis on the right and hit Audition or Vary."}
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-12">
        {/* Left: Group A 4x3 Pad Bank Map */}
        <div className="rounded-[4px] border-[1.5px] border-te-ink bg-paper p-3 shadow-te-sm lg:col-span-5">
          <div className="flex items-center justify-between border-b border-paper-3 pb-2">
            <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-te-ink">
              {locale === "zh-CN" ? "Group A 打击垫音色槽" : "Group A Pad Slots"}
            </span>
            <span className="font-mono text-[9.5px] text-te-orange font-bold">46.875 kHz</span>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            {PAD_ROWS.flat().map((k) => {
              const padId = `A${k}`;
              const meta = DEFAULT_PAD_KIT[padId];
              const isSel = selectedPad === padId;
              return (
                <button
                  key={padId}
                  type="button"
                  onClick={() => {
                    setSelectedPad(padId);
                    if (meta) {
                      setEngine(meta.engine);
                      const p = PRESETS_BY_ENGINE[meta.engine];
                      setPitchHz(p.pitchHz);
                      setDecay(p.decay);
                      setCutoff(p.cutoff);
                      setDrive(p.drive);
                      getDemoSynth().trigger(meta.role, 114, meta.note ?? 36);
                      demoBus.emitNote({
                        pad: padId,
                        role: meta.role,
                        note: meta.note ?? 36,
                        velocity: 114,
                        on: true,
                        kind: "play",
                        label: meta.alias,
                      });
                    }
                  }}
                  className={`rounded-[3px] border p-2 text-left transition-colors cursor-pointer ${
                    isSel
                      ? "border-te-ink bg-te-orange text-te-ink shadow-te-key"
                      : "border-te-ink/35 bg-paper-2/70 text-te-ink hover:border-te-ink hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[9.5px]">
                    <span className="font-bold">{k === "Enter" ? "ENTER" : padId}</span>
                    <span className={isSel ? "text-te-ink/80 font-bold" : "text-te-muted"}>#{meta?.slot}</span>
                  </div>
                  <div className="mt-1 truncate text-xs font-bold">{meta?.alias}</div>
                  <div className={`font-mono text-[9px] ${isSel ? "text-te-ink/85" : "text-te-muted"}`}>
                    {meta?.engine}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Live 46.875 kHz Synth Designer */}
        <div className="rounded-[4px] border-[1.5px] border-te-ink bg-paper p-3 shadow-te-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-3 pb-2">
            <div>
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-te-ink">
                {locale === "zh-CN" ? "合成音色实验室 · SVG 实时波形" : "46.875 kHz Synth Lab"}
              </div>
              <div className="font-mono text-[10px] text-te-muted">
                {selectedPad} · {DEFAULT_PAD_KIT[selectedPad]?.alias ?? "custom"} · {engine} Engine
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleVary}
                className="te-key inline-flex items-center gap-1 bg-paper-2 px-2.5 py-1 font-mono text-[11px] font-bold text-te-ink hover:bg-white cursor-pointer"
              >
                <ShuffleIcon className="size-3 text-te-orange" />
                {locale === "zh-CN" ? "Vary 随机灵感" : "Vary"}
              </button>
              <button
                type="button"
                onClick={() => auditionCustom()}
                className="te-key inline-flex items-center gap-1 bg-te-orange px-3 py-1 font-mono text-[11px] font-bold text-te-ink hover:brightness-95 cursor-pointer"
              >
                <PlayIcon className="size-3 fill-current" />
                {locale === "zh-CN" ? "试听音色" : "Audition"}
              </button>
            </div>
          </div>

          {/* Engine Tabs */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {ENGINES.map((eng) => (
              <button
                key={eng}
                type="button"
                onClick={() => {
                  setEngine(eng);
                  const preset = PRESETS_BY_ENGINE[eng];
                  setPitchHz(preset.pitchHz);
                  setDecay(preset.decay);
                  setCutoff(preset.cutoff);
                  setDrive(preset.drive);
                  auditionCustom({ engine: eng, ...preset });
                }}
                className={`rounded-[2px] border border-te-ink px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer ${
                  engine === eng ? "bg-te-ink text-paper" : "bg-paper-2 text-te-ink-2 hover:bg-white"
                }`}
              >
                {eng}
              </button>
            ))}
          </div>

          {/* Real-time Waveform & Envelope SVG */}
          <div className="mt-3 overflow-hidden rounded-[3px] border border-te-ink bg-[#151516] p-2">
            <svg viewBox="0 0 420 100" className="h-24 w-full">
              <line x1="0" y1="50" x2="420" y2="50" stroke="#2f2e32" strokeDasharray="3 3" strokeWidth="1" />
              <path d={envPath} fill="none" stroke="#5394b5" strokeWidth="1.4" opacity="0.85" />
              <path d={wavePath} fill="none" stroke="#f15a22" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </div>

          {/* 4 Tactile Sliders */}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] font-bold">
                <span className="text-te-muted">PITCH HZ</span>
                <span className="text-te-ink">{pitchHz} Hz</span>
              </div>
              <input
                type="range"
                min={45}
                max={880}
                value={pitchHz}
                onChange={(e) => setPitchHz(Number(e.currentTarget.value))}
                className="w-full accent-te-orange cursor-pointer"
              />
            </label>

            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] font-bold">
                <span className="text-te-muted">DECAY</span>
                <span className="text-te-ink">{Math.round(decay * 1000)} ms</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.8}
                step={0.01}
                value={decay}
                onChange={(e) => setDecay(Number(e.currentTarget.value))}
                className="w-full accent-te-orange cursor-pointer"
              />
            </label>

            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] font-bold">
                <span className="text-te-muted">LPF CUTOFF</span>
                <span className="text-te-ink">{cutoff} Hz</span>
              </div>
              <input
                type="range"
                min={250}
                max={8000}
                step={50}
                value={cutoff}
                onChange={(e) => setCutoff(Number(e.currentTarget.value))}
                className="w-full accent-te-orange cursor-pointer"
              />
            </label>

            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] font-bold">
                <span className="text-te-muted">DRIVE / MOD</span>
                <span className="text-te-ink">{Math.round(drive * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={drive}
                onChange={(e) => setDrive(Number(e.currentTarget.value))}
                className="w-full accent-te-orange cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
