"use client";

import { CheckIcon, Code2Icon, PlayIcon, RotateCcwIcon, ShuffleIcon, UploadIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { generateWebAudioSfxSnippet } from "@/lib/audio-export";
import { type CustomSynthEngine, getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";
import { demoBus } from "@/lib/demo-studio";
import { DEFAULT_PAD_KIT, PAD_ROWS } from "@/lib/ep133-device";

const ENGINES: readonly CustomSynthEngine[] = ["Analog", "FM", "Noise", "Pluck"];

const GAME_SFX_PRESETS: ReadonlyArray<{
  id: string;
  zh: string;
  en: string;
  engine: CustomSynthEngine;
  pitchHz: number;
  decay: number;
  cutoff: number;
  drive: number;
  quickRole?: string;
}> = [
  { id: "coin", zh: "Coin 金币", en: "Coin Ding", engine: "FM", pitchHz: 880, decay: 0.28, cutoff: 6400, drive: 0.25, quickRole: "coin" },
  { id: "jump", zh: "Jump 跳跃", en: "Jump Rise", engine: "Pluck", pitchHz: 260, decay: 0.18, cutoff: 4200, drive: 0.3, quickRole: "jump" },
  { id: "laser", zh: "Laser 激光", en: "Laser Pew", engine: "Analog", pitchHz: 780, decay: 0.2, cutoff: 5800, drive: 0.75, quickRole: "laser" },
  { id: "explosion", zh: "Explosion 爆炸", en: "Explosion", engine: "Noise", pitchHz: 180, decay: 0.55, cutoff: 950, drive: 0.85, quickRole: "explosion" },
  { id: "ui", zh: "UI Click 点击", en: "UI Click", engine: "Pluck", pitchHz: 620, decay: 0.06, cutoff: 4800, drive: 0.1, quickRole: "uiClick" },
  { id: "kick808", zh: "808 重底鼓", en: "808 Kick", engine: "Analog", pitchHz: 110, decay: 0.38, cutoff: 1400, drive: 0.45 },
];

export function StudioSoundsPanel({ locale, isGuide }: { locale: Locale; isGuide: boolean }) {
  const [selectedPad, setSelectedPad] = useState("A.");
  const [customNames, setCustomNames] = useState<Record<string, string>>(() => getDemoSynth().getCustomSampleMap());
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [engine, setEngine] = useState<CustomSynthEngine>("Analog");
  const [pitchHz, setPitchHz] = useState(110);
  const [decay, setDecay] = useState(0.34);
  const [cutoff, setCutoff] = useState(1800);
  const [drive, setDrive] = useState(0.35);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const auditionCustom = (overrides?: Partial<{ engine: CustomSynthEngine; pitchHz: number; decay: number; cutoff: number; drive: number }>) => {
    getDemoSynth().triggerCustomSynth({
      engine: overrides?.engine ?? engine,
      pitchHz: overrides?.pitchHz ?? pitchHz,
      decay: overrides?.decay ?? decay,
      cutoff: overrides?.cutoff ?? cutoff,
      drive: overrides?.drive ?? drive,
      velocity: 116,
    });
  };

  const handleUploadFiles = async (padId: string, file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    try {
      await getDemoSynth().loadCustomSampleFile(padId, file);
      setCustomNames(getDemoSynth().getCustomSampleMap());
      getDemoSynth().trigger("kick", 118, 36, padId);
    } catch {
      setUploadError(locale === "zh-CN" ? "无法解码该音频文件，请使用 WAV/MP3。" : "Could not decode audio file (use WAV/MP3).");
    }
  };

  const handleCopySnippet = async () => {
    const code = generateWebAudioSfxSnippet({ engine, pitchHz, decay, cutoff, drive });
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1500);
    } catch {
      // Ignore clipboard failures.
    }
  };

  const { wavePath, envPath } = useMemo(() => {
    const width = 420;
    const height = 100;
    const mid = height / 2;
    const cycles = Math.max(2, Math.min(18, pitchHz / 45));
    const wavePts: string[] = [];
    const envPts: string[] = [`0,${height - 8}`];

    for (let i = 0; i <= 84; i++) {
      const t = i / 84;
      const env = Math.exp(-t * (1.5 / Math.max(0.06, decay)));
      const phase = t * Math.PI * 2 * cycles;
      let sample = 0;
      if (engine === "FM") sample = Math.sin(phase + Math.sin(phase * 1.5) * (1 + drive * 3));
      else if (engine === "Noise") sample = Math.sin(phase * 3.7) * 0.5 + Math.cos(phase * 7.3) * 0.5;
      else if (engine === "Pluck") sample = 2 * Math.abs(2 * ((t * cycles) % 1) - 1) - 1;
      else sample = Math.tanh(Math.sin(phase) * (1 + drive * 3));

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
            ? "自定义采样 & 游戏 SFX 实验室：可直接把本地 WAV/MP3 拖进左侧打击垫替换声音（并会同步导出进 .WAV！）；右侧可快速捏出游戏金币/激光/爆炸音并一键复制零依赖 JS 代码。"
            : "Custom Samples & Game SFX Lab: Drop WAV/MP3 files onto any pad (baked right into .WAV exports!), or craft WebAudio SFX on the right and copy zero-dependency JS."}
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-12">
        {/* Left: Custom WAV Drag-and-Drop Pad Bank */}
        <div className="rounded-[4px] border-[1.5px] border-te-ink bg-paper p-3 shadow-te-sm lg:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between border-b border-paper-3 pb-2">
            <span className="font-mono text-[10.5px] font-bold uppercase text-te-ink">
              {locale === "zh-CN" ? "Group A 打击垫（支持拖放 WAV）" : "Group A Pads (Drop WAV/MP3)"}
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-[2px] border border-te-ink bg-paper-2 px-2 py-0.5 font-mono text-[10px] font-bold text-te-ink hover:bg-white cursor-pointer"
            >
              <UploadIcon className="size-3 text-te-orange" />
              {locale === "zh-CN" ? "上传样本" : "Load WAV"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                void handleUploadFiles(selectedPad, e.currentTarget.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
          </div>

          {uploadError ? <p className="text-[11px] text-te-red">{uploadError}</p> : null}

          <div className="grid grid-cols-3 gap-1.5">
            {PAD_ROWS.flat().map((k) => {
              const padId = `A${k}`;
              const meta = DEFAULT_PAD_KIT[padId];
              const custom = customNames[padId];
              const isSel = selectedPad === padId;
              return (
                <div
                  key={padId}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    setSelectedPad(padId);
                    void handleUploadFiles(padId, e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => {
                    setSelectedPad(padId);
                    if (meta) {
                      getDemoSynth().trigger(meta.role, 114, meta.note ?? 36, padId);
                      demoBus.emitNote({
                        pad: padId,
                        role: meta.role,
                        note: meta.note ?? 36,
                        velocity: 114,
                        on: true,
                        kind: "play",
                        label: custom ?? meta.alias,
                      });
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setSelectedPad(padId);
                  }}
                  className={`relative rounded-[3px] border p-2 text-left transition-colors cursor-pointer ${
                    isSel
                      ? "border-te-ink bg-te-orange text-te-ink shadow-te-key"
                      : "border-te-ink/35 bg-paper-2/70 text-te-ink hover:border-te-ink hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[9.5px]">
                    <span className="font-bold">{k === "Enter" ? "ENTER" : padId}</span>
                    {custom ? (
                      <button
                        type="button"
                        title="Restore synth"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          getDemoSynth().clearCustomSample(padId);
                          setCustomNames(getDemoSynth().getCustomSampleMap());
                        }}
                        className="rounded-[2px] bg-black/20 px-1 hover:bg-black/40"
                      >
                        <RotateCcwIcon className="size-2.5" />
                      </button>
                    ) : (
                      <span className={isSel ? "text-te-ink/80" : "text-te-muted"}>#{meta?.slot}</span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-xs font-bold">{custom ?? meta?.alias}</div>
                  <div className={`font-mono text-[9px] ${isSel ? "text-te-ink/85 font-bold" : "text-te-muted"}`}>
                    {custom ? "CUSTOM WAV" : meta?.engine}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Game Dev SFX & 46.875 kHz Synth Lab */}
        <div className="rounded-[4px] border-[1.5px] border-te-ink bg-paper p-3 shadow-te-sm lg:col-span-7 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-3 pb-2">
            <div>
              <div className="font-mono text-[10.5px] font-bold uppercase text-te-ink">
                {locale === "zh-CN" ? "合成音色 & 游戏 SFX 生成器" : "Synth & Game SFX Lab"}
              </div>
              <div className="font-mono text-[10px] text-te-muted">
                {engine} · {pitchHz} Hz · {Math.round(decay * 1000)} ms
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopySnippet()}
                className="te-key inline-flex items-center gap-1 bg-te-ink px-2.5 py-1 font-mono text-[10.5px] font-bold text-paper cursor-pointer"
              >
                {copiedCode ? <CheckIcon className="size-3 text-good" /> : <Code2Icon className="size-3 text-te-orange" />}
                {copiedCode
                  ? locale === "zh-CN"
                    ? "已复制 JS 代码"
                    : "Copied JS"
                  : locale === "zh-CN"
                    ? "复制 WebAudio JS"
                    : "Copy WebAudio JS"}
              </button>

              <button
                type="button"
                onClick={() => {
                  const pick = ENGINES[Math.floor(Math.random() * ENGINES.length)] ?? "Analog";
                  const np = Math.round(55 + Math.random() * 560);
                  const nd = Number((0.06 + Math.random() * 0.52).toFixed(2));
                  const nc = Math.round(500 + Math.random() * 6800);
                  const ndrv = Number((0.1 + Math.random() * 0.8).toFixed(2));
                  setEngine(pick);
                  setPitchHz(np);
                  setDecay(nd);
                  setCutoff(nc);
                  setDrive(ndrv);
                  auditionCustom({ engine: pick, pitchHz: np, decay: nd, cutoff: nc, drive: ndrv });
                }}
                className="te-key inline-flex items-center gap-1 bg-paper-2 px-2 py-1 font-mono text-[10.5px] font-bold text-te-ink hover:bg-white cursor-pointer"
              >
                <ShuffleIcon className="size-3 text-te-orange" />
                Vary
              </button>

              <button
                type="button"
                onClick={() => auditionCustom()}
                className="te-key inline-flex items-center gap-1 bg-te-orange px-2.5 py-1 font-mono text-[10.5px] font-bold text-te-ink cursor-pointer"
              >
                <PlayIcon className="size-3 fill-current" />
                {locale === "zh-CN" ? "试听" : "Audition"}
              </button>
            </div>
          </div>

          {/* Game SFX Quick Presets */}
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 font-mono text-[9.5px] font-bold uppercase text-te-muted">
              {locale === "zh-CN" ? "游戏 SFX：" : "SFX:"}
            </span>
            {GAME_SFX_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setEngine(p.engine);
                  setPitchHz(p.pitchHz);
                  setDecay(p.decay);
                  setCutoff(p.cutoff);
                  setDrive(p.drive);
                  if (p.quickRole) getDemoSynth().trigger(p.quickRole, 118, 72);
                  else auditionCustom(p);
                }}
                className="rounded-[2px] border border-te-ink/40 bg-paper-2 px-2 py-0.5 font-mono text-[10px] font-bold text-te-ink hover:border-te-ink hover:bg-white cursor-pointer"
              >
                {locale === "zh-CN" ? p.zh : p.en}
              </button>
            ))}
          </div>

          {/* Waveform SVG */}
          <div className="overflow-hidden rounded-[3px] border border-te-ink bg-[#151516] p-2">
            <svg viewBox="0 0 420 100" className="h-24 w-full">
              <line x1="0" y1="50" x2="420" y2="50" stroke="#2f2e32" strokeDasharray="3 3" strokeWidth="1" />
              <path d={envPath} fill="none" stroke="#5394b5" strokeWidth="1.4" opacity="0.85" />
              <path d={wavePath} fill="none" stroke="#f15a22" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </div>

          {/* Engine + 4 Sliders */}
          <div className="flex flex-wrap gap-1.5">
            {ENGINES.map((eng) => (
              <button
                key={eng}
                type="button"
                onClick={() => {
                  setEngine(eng);
                  auditionCustom({ engine: eng });
                }}
                className={`rounded-[2px] border border-te-ink px-2.5 py-0.5 font-mono text-[10.5px] font-bold cursor-pointer ${
                  engine === eng ? "bg-te-ink text-paper" : "bg-paper-2 text-te-ink-2"
                }`}
              >
                {eng}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] font-bold">
                <span className="text-te-muted">PITCH HZ</span>
                <span>{pitchHz} Hz</span>
              </div>
              <input type="range" min={45} max={960} value={pitchHz} onChange={(e) => setPitchHz(Number(e.currentTarget.value))} className="w-full accent-te-orange cursor-pointer" />
            </label>
            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] font-bold">
                <span className="text-te-muted">DECAY</span>
                <span>{Math.round(decay * 1000)} ms</span>
              </div>
              <input type="range" min={0.04} max={0.8} step={0.01} value={decay} onChange={(e) => setDecay(Number(e.currentTarget.value))} className="w-full accent-te-orange cursor-pointer" />
            </label>
            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] font-bold">
                <span className="text-te-muted">LPF CUTOFF</span>
                <span>{cutoff} Hz</span>
              </div>
              <input type="range" min={250} max={8000} step={50} value={cutoff} onChange={(e) => setCutoff(Number(e.currentTarget.value))} className="w-full accent-te-orange cursor-pointer" />
            </label>
            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] font-bold">
                <span className="text-te-muted">DRIVE</span>
                <span>{Math.round(drive * 100)}%</span>
              </div>
              <input type="range" min={0} max={1} step={0.05} value={drive} onChange={(e) => setDrive(Number(e.currentTarget.value))} className="w-full accent-te-orange cursor-pointer" />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
