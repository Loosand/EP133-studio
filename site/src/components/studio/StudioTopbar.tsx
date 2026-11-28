"use client";

import {
  CableIcon,
  CheckIcon,
  ChevronDownIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileAudioIcon,
  FileCode2Icon,
  GlobeIcon,
  LibraryIcon,
  PianoIcon,
  PlayIcon,
  RepeatIcon,
  SkipBackIcon,
  SlidersHorizontalIcon,
  SquareIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { exportPatternToMidiBlob, downloadBlob, renderPatternToWavBlob } from "@/lib/audio-export";
import { getDemoSynth } from "@/lib/browser-synth";
import { type Locale, OFFICIAL_EP133_URL } from "@/lib/content";
import type { DemoTrack } from "@/lib/demo-studio";
import { type MidiConnectionState, webMidiManager } from "@/lib/web-midi";

export interface StudioTopbarProps {
  locale: Locale;
  onToggleLocale: () => void;
  libraryOpen: boolean;
  onToggleLibrary: () => void;
  bottomOpen: boolean;
  onToggleBottom: () => void;
  hardwareOpen: boolean;
  onToggleHardware: () => void;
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
  onRewind: () => void;
  onToggleLoop: () => void;
  onChangeBpm: (bpm: number) => void;
  getNotationText: () => string;
}

export function StudioTopbar({
  locale,
  onToggleLocale,
  libraryOpen,
  onToggleLibrary,
  bottomOpen,
  onToggleBottom,
  hardwareOpen,
  onToggleHardware,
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
  onRewind,
  onToggleLoop,
  onChangeBpm,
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

  const bar = Math.floor(currentStep / 16) + 1;
  const beat = Math.floor((currentStep % 16) / 4) + 1;
  const sub = (currentStep % 4) + 1;
  const progressPct = playing ? Math.round(((currentStep + 1) / Math.max(1, totalSteps)) * 100) : 0;

  return (
    <header className="sticky top-0 z-30 flex min-h-[52px] flex-wrap items-center justify-between gap-2.5 border-b border-te-ink/14 bg-[#f5f4f0] px-3.5 py-1.5">
      {/* Left Cluster: Brand + Logic-style Collapsible Drawer & Hardware Toggles */}
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/" className="mr-1 flex items-center gap-2 no-underline" title="Back to Landing Page">
          <span className="te-key inline-flex size-7 items-center justify-center rounded-[6px] bg-te-orange font-mono text-[11px] font-black text-te-ink">
            EP
          </span>
        </Link>

        <button
          type="button"
          aria-pressed={libraryOpen}
          onClick={onToggleLibrary}
          title={locale === "zh-CN" ? "曲库与 AI 抽屉 (快捷键 L)" : "Toggle Library Drawer (L)"}
          className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
            libraryOpen
              ? "border-te-ink/25 bg-white text-te-ink shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
              : "border-te-ink/12 bg-transparent text-te-ink-2 hover:bg-white/70 hover:text-te-ink"
          }`}
        >
          <LibraryIcon className="size-3.5" />
          <span className="hidden sm:inline">{locale === "zh-CN" ? "曲库" : "Library"}</span>
          <kbd className="hidden xl:inline text-[9px] text-te-muted">L</kbd>
        </button>

        <button
          type="button"
          aria-pressed={bottomOpen}
          onClick={onToggleBottom}
          title={locale === "zh-CN" ? "混音台与工具抽屉 (快捷键 X)" : "Toggle Mixer & Smart Drawer (X)"}
          className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
            bottomOpen
              ? "border-te-ink/25 bg-white text-te-ink shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
              : "border-te-ink/12 bg-transparent text-te-ink-2 hover:bg-white/70 hover:text-te-ink"
          }`}
        >
          <SlidersHorizontalIcon className="size-3.5" />
          <span className="hidden sm:inline">{locale === "zh-CN" ? "混音台" : "Mixer"}</span>
          <kbd className="hidden xl:inline text-[9px] text-te-muted">X</kbd>
        </button>

        <button
          type="button"
          aria-pressed={hardwareOpen}
          onClick={onToggleHardware}
          title={locale === "zh-CN" ? "弹出 / 收起 EP-133 硬件乐器窗 (快捷键 K)" : "Toggle Floating EP-133 Hardware (K)"}
          className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
            hardwareOpen
              ? "border-te-orange/50 bg-te-orange text-te-ink shadow-[0_1px_2px_rgba(241,90,34,0.2)]"
              : "border-te-ink/18 bg-white text-te-ink hover:border-te-orange/45"
          }`}
        >
          <PianoIcon className="size-3.5" />
          <span>{locale === "zh-CN" ? "EP-133 硬件" : "EP-133"}</span>
          <kbd className={`hidden xl:inline text-[9px] ${hardwareOpen ? "text-te-ink/75" : "text-te-muted"}`}>K</kbd>
        </button>
      </div>

      {/* Center Cluster: Logic Pro Recessed OLED Transport + LCD Bar */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-0.5 rounded-[6px] border border-te-ink/14 bg-white p-0.5">
          <button
            type="button"
            onClick={onRewind}
            title={locale === "zh-CN" ? "回到开头" : "Return to beginning"}
            className="rounded-[4px] p-1.5 text-te-ink-2 hover:bg-paper-2 hover:text-te-ink cursor-pointer"
          >
            <SkipBackIcon className="size-3.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            title={locale === "zh-CN" ? "播放 / 停止 (空格)" : "Play / Stop (Space)"}
            className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
              playing ? "bg-te-ink text-paper" : "bg-te-orange text-te-ink hover:brightness-95"
            }`}
          >
            {playing ? <SquareIcon className="size-3 fill-current" /> : <PlayIcon className="size-3 fill-current" />}
            <span>{playing ? (locale === "zh-CN" ? "停止" : "Stop") : locale === "zh-CN" ? "播放" : "Play"}</span>
          </button>

          <button
            type="button"
            aria-pressed={loop}
            onClick={onToggleLoop}
            title={locale === "zh-CN" ? "循环播放" : "Loop"}
            className={`rounded-[4px] p-1.5 transition-colors cursor-pointer ${
              loop ? "bg-te-orange-soft/75 text-te-ink" : "text-te-muted hover:bg-paper-2 hover:text-te-ink"
            }`}
          >
            <RepeatIcon className="size-3.5" />
          </button>
        </div>

        {/* Recessed OLED Status Display */}
        <div className="relative hidden md:flex items-center gap-3 overflow-hidden rounded-[6px] border border-te-ink/25 bg-[#1a1918] px-3.5 py-1.5 text-[#f4f1ea] shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]">
          <div className="flex items-baseline gap-1 font-mono tabular-nums">
            <span className={`text-[13px] font-bold ${playing ? "text-te-orange" : "text-[#f4f1ea]"}`}>
              {String(bar).padStart(3, "0")}
            </span>
            <span className="text-[11px] text-white/35">·</span>
            <span className="text-[13px] font-semibold">{beat}</span>
            <span className="text-[11px] text-white/35">·</span>
            <span className="text-[13px] font-semibold text-white/75">{sub}</span>
          </div>

          <span className="h-4 w-px bg-white/15" aria-hidden="true" />

          <label className="flex items-baseline gap-1 font-mono">
            <input
              type="number"
              min={40}
              max={240}
              value={Math.round(bpm)}
              aria-label="Tempo BPM"
              onChange={(e) => {
                const n = Number(e.currentTarget.value);
                if (Number.isFinite(n)) onChangeBpm(Math.max(40, Math.min(240, Math.round(n))));
              }}
              className="w-10 bg-transparent text-right text-[13px] font-bold tabular-nums text-[#f4f1ea] focus:outline-none focus:text-te-orange"
            />
            <span className="text-[9.5px] font-semibold uppercase text-white/50">BPM</span>
          </label>

          <span className="hidden lg:inline-block h-4 w-px bg-white/15" aria-hidden="true" />

          <div className="hidden lg:flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-[12px] font-semibold text-white/90">{Math.round(swing)}%</span>
            <span className="text-[9px] uppercase text-white/45">SWING</span>
          </div>

          <span className="hidden xl:inline-block h-4 w-px bg-white/15" aria-hidden="true" />

          <div className="hidden xl:flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-[12px] font-semibold text-white/90">{bars}</span>
            <span className="text-[9px] uppercase text-white/45">{bars > 1 ? "BARS" : "BAR"}</span>
          </div>

          {/* Slim bottom progress hairline */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
            <div
              className="h-full bg-te-orange transition-[width] duration-75"
              style={{ width: `${playing ? progressPct : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Right Cluster: Web MIDI, Export, Language */}
      <div className="flex items-center gap-1.5">
        <div ref={midiRef} className="relative">
          <button
            type="button"
            onClick={() => setMidiOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
              midiState.connected
                ? "border-good/40 bg-good/15 text-te-ink"
                : "border-te-ink/14 bg-white text-te-ink-2 hover:text-te-ink"
            }`}
          >
            <span className={`inline-block size-2 rounded-full ${midiState.connected ? "bg-good" : "bg-te-muted/60"}`} />
            <CableIcon className="size-3" />
            <span className="hidden sm:inline">
              {midiState.connected ? "USB MIDI" : locale === "zh-CN" ? "连真机" : "MIDI"}
            </span>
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
                    ? "当前浏览器不支持 Web MIDI API。无实体琴仍可完整使用网页工作站；如需直连 EP-133，请用桌面 Chrome / Edge / Arc 打开。"
                    : "Web MIDI requires desktop Chrome, Edge, or Arc. You can still use the full browser workstation without hardware!"}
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
                      className="w-full rounded-[4px] border border-te-ink/20 bg-white px-2 py-1 font-mono text-[11px]"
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
                      className="w-full rounded-[4px] border border-te-ink/20 bg-white px-2 py-1 font-mono text-[11px]"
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

        <div ref={exportRef} className="relative">
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-[5px] border border-te-ink/14 bg-white px-2.5 py-1.5 font-mono text-[11px] font-semibold text-te-ink hover:bg-paper-2 cursor-pointer"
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
                className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left font-mono text-[11px] font-bold text-te-ink hover:bg-te-orange-soft/60 cursor-pointer"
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
                className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left font-mono text-[11px] font-bold text-te-ink hover:bg-te-orange-soft/60 cursor-pointer"
              >
                <FileCode2Icon className="size-3.5 text-te-blue" />
                <span>{locale === "zh-CN" ? "导出标准 MIDI (.mid)" : "Export Standard .MID"}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyNotation()}
                className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left font-mono text-[11px] font-bold text-te-ink hover:bg-paper-2 cursor-pointer"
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
          onClick={onToggleLocale}
          className="inline-flex items-center gap-1 rounded-[5px] border border-te-ink/14 bg-white px-2 py-1.5 font-mono text-[10.5px] font-semibold text-te-ink hover:bg-paper-2 cursor-pointer"
          title="Switch Language"
        >
          <GlobeIcon className="size-3 text-te-orange" />
          <span>{locale === "zh-CN" ? "中/EN" : "EN/中"}</span>
        </button>
      </div>
    </header>
  );
}
