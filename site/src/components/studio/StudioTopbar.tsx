"use client";

import {
  BotIcon,
  CableIcon,
  CheckIcon,
  ChevronDownIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileAudioIcon,
  FileCode2Icon,
  GlobeIcon,
  PlayIcon,
  RepeatIcon,
  SquareIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { WorkbenchTabId } from "@/components/InteractiveWorkbench";
import { exportPatternToMidiBlob, downloadBlob, renderPatternToWavBlob } from "@/lib/audio-export";
import { getDemoSynth } from "@/lib/browser-synth";
import { type Locale, OFFICIAL_EP133_URL } from "@/lib/content";
import type { DemoTrack } from "@/lib/demo-studio";
import { type MidiConnectionState, webMidiManager } from "@/lib/web-midi";

export interface StudioTopbarProps {
  locale: Locale;
  onToggleLocale: () => void;
  activeTab: WorkbenchTabId;
  onChangeTab: (tab: WorkbenchTabId) => void;
  isGuide: boolean;
  onToggleGuide: () => void;
  aiOpen: boolean;
  onToggleAi: () => void;
  playing: boolean;
  loop: boolean;
  bars: 1 | 2 | 4;
  bpm: number;
  swing: number;
  currentStep: number;
  totalSteps: number;
  patternName: string;
  tracks: readonly DemoTrack[];
  midiState: MidiConnectionState;
  onConnectMidi: () => Promise<void>;
  onDisconnectMidi: () => void;
  onSelectMidiInput: (id: string) => void;
  onSelectMidiOutput: (id: string) => void;
  onTogglePlay: () => void;
  onToggleLoop: () => void;
  onChangeBars: (bars: 1 | 2 | 4) => void;
  getNotationText: () => string;
}

export function StudioTopbar({
  locale,
  onToggleLocale,
  activeTab,
  onChangeTab,
  isGuide,
  onToggleGuide,
  aiOpen,
  onToggleAi,
  playing,
  loop,
  bars,
  bpm,
  swing,
  currentStep,
  totalSteps,
  patternName,
  tracks,
  midiState,
  onConnectMidi,
  onDisconnectMidi,
  onSelectMidiInput,
  onSelectMidiOutput,
  onTogglePlay,
  onToggleLoop,
  onChangeBars,
  getNotationText,
}: StudioTopbarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const [midiOpen, setMidiOpen] = useState(false);
  const [renderingWav, setRenderingWav] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const exportRef = useRef<HTMLDivElement>(null);
  const midiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocDown = (e: PointerEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) setExportOpen(false);
      if (midiRef.current && !midiRef.current.contains(e.target as Node)) setMidiOpen(false);
    };
    document.addEventListener("pointerdown", onDocDown);
    return () => document.removeEventListener("pointerdown", onDocDown);
  }, []);

  const handleExportWav = async () => {
    setRenderingWav(true);
    try {
      const synth = getDemoSynth();
      const blob = await renderPatternToWavBlob(bpm, swing, tracks, synth.getAllCustomBuffers());
      downloadBlob(blob, `${patternName.trim() || "ep133-loop"}.wav`);
      setExportOpen(false);
    } finally {
      setRenderingWav(false);
    }
  };

  const handleExportMidi = () => {
    const blob = exportPatternToMidiBlob(bpm, swing, tracks, patternName.trim() || "ep133-loop");
    downloadBlob(blob, `${patternName.trim() || "ep133-loop"}.mid`);
    setExportOpen(false);
  };

  const handleCopyNotation = async () => {
    try {
      await navigator.clipboard.writeText(getNotationText());
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 1400);
    } catch {
      // Ignore clipboard failures.
    }
  };

  const tabs: ReadonlyArray<{ id: WorkbenchTabId; zh: string; en: string }> = [
    { id: "beat", zh: "节拍", en: "Beat" },
    { id: "song", zh: "编曲", en: "Song" },
    { id: "sounds", zh: "音色 / 采样", en: "Sounds & SFX" },
    { id: "guide", zh: "图鉴", en: "Atlas" },
  ];

  const bar = Math.floor(currentStep / 16) + 1;
  const beat = Math.floor((currentStep % 16) / 4) + 1;
  const progressPct = playing ? Math.round(((currentStep + 1) / Math.max(1, totalSteps)) * 100) : 0;

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-te-ink/15 bg-paper/92 px-3.5 py-2 backdrop-blur-md shadow-[0_1px_2px_rgba(24,22,20,0.04)]">
      {/* Left: Brand Link Back Home + View Tabs */}
      <div className="flex flex-wrap items-center gap-2.5">
        <Link href="/" className="flex items-center gap-2 no-underline" title="Back to Landing Page">
          <span className="te-key inline-flex size-6 items-center justify-center rounded-[5px] bg-te-orange font-mono text-[10px] font-black text-te-ink">
            EP
          </span>
          <div className="hidden xl:block leading-none">
            <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-te-ink">
              EP-133 STUDIO
            </div>
            <div className="font-mono text-[8px] uppercase tracking-[0.1em] text-te-muted">
              WEB WORKSTATION
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-0.5 rounded-[6px] border border-te-ink/15 bg-paper-2 p-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`rounded-[4px] px-2.5 py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                activeTab === t.id ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
              }`}
            >
              {locale === "zh-CN" ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      {/* Center: Transport + Multi-bar + Now Playing */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onTogglePlay}
          className={`te-key inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer ${
            playing ? "bg-te-ink text-paper" : "bg-te-orange text-te-ink"
          }`}
        >
          {playing ? <SquareIcon className="size-3 fill-current" /> : <PlayIcon className="size-3 fill-current" />}
          {playing ? (locale === "zh-CN" ? "停止" : "Stop") : locale === "zh-CN" ? "播放" : "Play"}
        </button>

        <button
          type="button"
          aria-pressed={loop}
          onClick={onToggleLoop}
          className={`te-key inline-flex items-center gap-1 px-2 py-1 font-mono text-[11px] font-bold cursor-pointer ${
            loop ? "bg-te-ink text-paper" : "bg-paper text-te-ink-2"
          }`}
        >
          <RepeatIcon className="size-3" />
          <span className="hidden sm:inline">{locale === "zh-CN" ? "循环" : "Loop"}</span>
        </button>

        <div className="flex items-center rounded-[6px] border border-te-ink/15 bg-paper-2 p-0.5 font-mono text-[10px] font-bold">
          {([1, 2, 4] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => onChangeBars(b)}
              className={`rounded-[4px] px-1.5 py-0.5 cursor-pointer ${
                bars === b ? "bg-te-orange text-te-ink" : "text-te-ink-2 hover:text-te-ink"
              }`}
              title={`${b} bar${b > 1 ? "s" : ""}`}
            >
              {b}B
            </button>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-2 rounded-[6px] border border-te-ink/15 bg-paper px-2.5 py-1 min-w-[155px]">
          <div className="h-2 w-14 overflow-hidden rounded-[2px] border border-te-ink/20 bg-paper-2">
            <div
              className={playing ? "h-full np-fill-active transition-[width] duration-75" : "h-full bg-paper-3"}
              style={{ width: `${playing ? progressPct : 0}%` }}
            />
          </div>
          <span className="font-mono text-[10px] font-bold text-te-ink">
            {playing ? `BAR ${bar}.${beat} · ${Math.round(bpm)}` : `IDLE · ${Math.round(bpm)} BPM`}
          </span>
        </div>
      </div>

      {/* Right: Web MIDI + Export + AI Toggle + Guide + Lang */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Chrome Web MIDI Hardware Dropdown */}
        <div ref={midiRef} className="relative">
          <button
            type="button"
            onClick={() => setMidiOpen((v) => !v)}
            className={`te-key inline-flex items-center gap-1 px-2 py-1 font-mono text-[10.5px] font-bold cursor-pointer ${
              midiState.connected ? "bg-good/20 text-te-ink" : "bg-paper text-te-ink-2 hover:bg-white"
            }`}
          >
            <span
              className={`inline-block size-2 rounded-full ${
                midiState.connected ? "bg-good" : "bg-te-muted"
              }`}
            />
            <CableIcon className="size-3" />
            <span>{midiState.connected ? "USB MIDI" : locale === "zh-CN" ? "连真机" : "Web MIDI"}</span>
          </button>

          {midiOpen ? (
            <div className="te-card absolute right-0 top-full z-40 mt-2 w-72 p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-te-ink/10 pb-1.5">
                <strong className="font-mono text-[11px] uppercase text-te-ink">
                  {locale === "zh-CN" ? "浏览器 Web MIDI 直连" : "Chrome Web MIDI Hardware"}
                </strong>
                {midiState.connected ? (
                  <button
                    type="button"
                    onClick={onDisconnectMidi}
                    className="font-mono text-[10px] font-bold text-te-red underline cursor-pointer"
                  >
                    {locale === "zh-CN" ? "断开" : "Disconnect"}
                  </button>
                ) : null}
              </div>

              {!webMidiManager.isSupported() ? (
                <p className="text-[11px] leading-relaxed text-te-ink-2">
                  {locale === "zh-CN"
                    ? "当前浏览器不支持 Web MIDI API。无实体琴仍可完整使用网页模拟器；如需直连 EP-133，请用桌面 Chrome / Edge / Arc 打开。"
                    : "Web MIDI requires desktop Chrome, Edge, or Arc. You can still use the full browser simulator without hardware!"}
                </p>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void onConnectMidi()}
                    className="te-key w-full bg-te-orange px-2.5 py-1.5 font-mono text-[11px] font-bold text-te-ink cursor-pointer"
                  >
                    {midiState.connected
                      ? locale === "zh-CN"
                        ? "重新扫描 USB MIDI 端口"
                        : "Rescan MIDI Ports"
                      : locale === "zh-CN"
                        ? "授权并连接 EP-133 USB MIDI"
                        : "Connect USB MIDI Hardware"}
                  </button>

                  {midiState.error ? <p className="text-[11px] text-te-red">{midiState.error}</p> : null}

                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] font-bold uppercase text-te-muted">MIDI OUT</span>
                    <select
                      value={midiState.selectedOutputId ?? ""}
                      onChange={(e) => onSelectMidiOutput(e.currentTarget.value)}
                      className="w-full rounded-[2px] border border-te-ink bg-white px-2 py-1 font-mono text-[11px]"
                    >
                      <option value="">{midiState.outputs.length ? "Select output..." : "No outputs found"}</option>
                      {midiState.outputs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] font-bold uppercase text-te-muted">MIDI IN</span>
                    <select
                      value={midiState.selectedInputId ?? ""}
                      onChange={(e) => onSelectMidiInput(e.currentTarget.value)}
                      className="w-full rounded-[2px] border border-te-ink bg-white px-2 py-1 font-mono text-[11px]"
                    >
                      <option value="">{midiState.inputs.length ? "Select input..." : "No inputs found"}</option>
                      {midiState.inputs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              <div className="border-t border-te-ink/10 pt-2">
                <a
                  href={OFFICIAL_EP133_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-te-ink-2 transition-colors hover:text-te-orange"
                >
                  <span>
                    {locale === "zh-CN"
                      ? "还没有实体 EP-133？前往 Teenage Engineering 官方了解"
                      : "Need the hardware? View EP-133 at Teenage Engineering"}
                  </span>
                  <ExternalLinkIcon className="size-3 shrink-0" />
                </a>
              </div>
            </div>
          ) : null}
        </div>

        {/* Export WAV / MIDI / Notation */}
        <div ref={exportRef} className="relative">
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            className="te-key inline-flex items-center gap-1 bg-paper px-2 py-1 font-mono text-[10.5px] font-bold text-te-ink hover:bg-white cursor-pointer"
          >
            <DownloadIcon className="size-3" />
            <span>{locale === "zh-CN" ? "导出" : "Export"}</span>
            <ChevronDownIcon className="size-3 text-te-muted" />
          </button>

          {exportOpen ? (
            <div className="te-card absolute right-0 top-full z-40 mt-2 w-56 p-1.5 space-y-1 text-xs">
              <button
                type="button"
                disabled={renderingWav}
                onClick={() => void handleExportWav()}
                className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left font-mono text-[11px] font-bold text-te-ink hover:bg-te-orange-soft/60 cursor-pointer"
              >
                <FileAudioIcon className="size-3.5 text-te-orange" />
                <span>
                  {renderingWav
                    ? locale === "zh-CN"
                      ? "正在渲染 WAV..."
                      : "Rendering WAV..."
                    : locale === "zh-CN"
                      ? "导出无缝循环 .WAV"
                      : "Export Seamless .WAV"}
                </span>
              </button>
              <button
                type="button"
                onClick={handleExportMidi}
                className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left font-mono text-[11px] font-bold text-te-ink hover:bg-te-orange-soft/60 cursor-pointer"
              >
                <FileCode2Icon className="size-3.5 text-te-blue" />
                <span>{locale === "zh-CN" ? "导出标准 MIDI (.mid)" : "Export Standard .MID"}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyNotation()}
                className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left font-mono text-[11px] font-bold text-te-ink hover:bg-paper-2 cursor-pointer"
              >
                {copiedText ? <CheckIcon className="size-3.5 text-good" /> : <DownloadIcon className="size-3.5" />}
                <span>
                  {copiedText
                    ? locale === "zh-CN"
                      ? "已复制文本记号"
                      : "Notation Copied"
                    : locale === "zh-CN"
                      ? "复制文本音符记号"
                      : "Copy Text Notation"}
                </span>
              </button>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          aria-pressed={aiOpen}
          onClick={onToggleAi}
          className={`te-key inline-flex items-center gap-1 px-2 py-1 font-mono text-[10.5px] font-bold cursor-pointer ${
            aiOpen ? "bg-te-ink text-paper" : "bg-paper text-te-ink-2 hover:bg-white"
          }`}
        >
          <BotIcon className="size-3 text-te-orange" />
          <span>{locale === "zh-CN" ? "AI 副驾" : "AI Copilot"}</span>
        </button>

        <button
          type="button"
          aria-pressed={isGuide}
          onClick={onToggleGuide}
          className={`te-key hidden sm:inline-block px-2 py-1 font-mono text-[10.5px] font-bold cursor-pointer ${
            isGuide ? "bg-te-orange-soft text-te-ink" : "bg-te-ink text-paper"
          }`}
        >
          {locale === "zh-CN" ? (isGuide ? "新手" : "专业") : isGuide ? "Guide" : "Pro"}
        </button>

        <button
          type="button"
          onClick={onToggleLocale}
          className="te-key inline-flex items-center gap-1 bg-paper px-2 py-1 font-mono text-[10.5px] font-bold text-te-ink hover:bg-white cursor-pointer"
          title="Switch Language"
        >
          <GlobeIcon className="size-3 text-te-orange" />
          {locale === "zh-CN" ? "中/EN" : "EN/中"}
        </button>
      </div>
    </header>
  );
}
