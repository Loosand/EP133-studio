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
  PianoIcon,
  PlayIcon,
  RepeatIcon,
  SkipBackIcon,
  SlidersHorizontalIcon,
  SquareIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BrandMark, BrandWordmark } from "@ep133/ui/brand-logo";
import { Button } from "@ep133/ui/button";
import { Input } from "@ep133/ui/input";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ep133/ui/menu";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@ep133/ui/popover";
import { SelectField } from "@ep133/ui/select";
import { Toggle } from "@ep133/ui/toggle";
import { downloadBlob, exportPatternToMidiBlob, renderPatternToWavBlob } from "@/lib/audio-export";
import { getDemoSynth } from "@/lib/browser-synth";
import { type Locale, OFFICIAL_EP133_URL } from "@/lib/content";
import type { DemoTrack } from "@/lib/demo-studio";
import { type MidiConnectionState, webMidiManager } from "@/lib/web-midi";

export interface StudioTopbarProps {
  locale: Locale;
  onToggleLocale: () => void;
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
  const [renderingWav, setRenderingWav] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const handleExportWav = async () => {
    setRenderingWav(true);
    try {
      const synth = getDemoSynth();
      const blob = await renderPatternToWavBlob(bpm, swing, tracks, synth.getAllCustomBuffers());
      downloadBlob(blob, `${patternName.trim() || "ep133-loop"}.wav`);
    } finally {
      setRenderingWav(false);
    }
  };

  const handleExportMidi = () => {
    const blob = exportPatternToMidiBlob(bpm, swing, tracks, patternName.trim() || "ep133-loop");
    downloadBlob(blob, `${patternName.trim() || "ep133-loop"}.mid`);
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
      {/* Left Cluster: Brand + Drawer & Hardware Toggles */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/"
          className="group mr-1 flex items-center gap-2.5 no-underline"
          title="Back to Landing Page"
        >
          <BrandMark size={26} className="transition-opacity group-hover:opacity-85" />
          <BrandWordmark height={14} className="hidden 2xl:inline-block" />
        </Link>

        <Toggle
          pressed={bottomOpen}
          onPressedChange={onToggleBottom}
          variant="default"
          size="sm"
          title={locale === "zh-CN" ? "混音台与工具抽屉 (快捷键 X)" : "Toggle Mixer & Smart Drawer (X)"}
        >
          <SlidersHorizontalIcon className="size-3.5" />
          <span className="hidden sm:inline">{locale === "zh-CN" ? "混音台" : "Mixer"}</span>
          <kbd className="hidden xl:inline text-[9px] text-te-muted">X</kbd>
        </Toggle>

        <Toggle
          pressed={hardwareOpen}
          onPressedChange={onToggleHardware}
          variant="hardware"
          size="sm"
          title={
            locale === "zh-CN"
              ? "显隐 EP-133 硬件乐器窗 · 自动记住偏好 · 快捷键 K"
              : "Toggle Floating EP-133 Hardware · Saved Preference · Shortcut K"
          }
        >
          <span className={`inline-block size-2 rounded-full ${hardwareOpen ? "bg-te-ink" : "bg-te-orange"}`} />
          <PianoIcon className="size-3.5" />
          <span>{locale === "zh-CN" ? "EP-133 硬件" : "EP-133 Hardware"}</span>
          <kbd className={`hidden xl:inline text-[9px] ${hardwareOpen ? "text-te-ink/75" : "text-te-muted"}`}>K</kbd>
        </Toggle>
      </div>

      {/* Center Cluster: Logic Pro Recessed OLED Transport + LCD Bar */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-0.5 rounded-[6px] border border-te-ink/14 bg-white p-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onRewind}
            title={locale === "zh-CN" ? "回到开头" : "Return to beginning"}
            className="size-6 rounded-[4px]"
          >
            <SkipBackIcon className="size-3.5 fill-current" />
          </Button>

          <Button
            type="button"
            variant={playing ? "dark" : "primary"}
            size="xs"
            onClick={onTogglePlay}
            title={locale === "zh-CN" ? "播放 / 停止 (空格)" : "Play / Stop (Space)"}
            className="rounded-[4px] border-0 shadow-none"
          >
            {playing ? <SquareIcon className="size-3 fill-current" /> : <PlayIcon className="size-3 fill-current" />}
            <span>{playing ? (locale === "zh-CN" ? "停止" : "Stop") : locale === "zh-CN" ? "播放" : "Play"}</span>
          </Button>

          <Toggle
            pressed={loop}
            onPressedChange={onToggleLoop}
            variant="icon"
            size="icon-sm"
            title={locale === "zh-CN" ? "循环播放" : "Loop"}
            className="rounded-[4px] p-1.5"
          >
            <RepeatIcon className="size-3.5" />
          </Toggle>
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
            <Input
              variant="oled"
              type="number"
              min={40}
              max={240}
              value={String(Math.round(bpm))}
              aria-label="Tempo BPM"
              onChange={(e) => {
                const n = Number(e.currentTarget.value);
                if (Number.isFinite(n)) onChangeBpm(Math.max(40, Math.min(240, Math.round(n))));
              }}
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

      {/* Right Cluster: Web MIDI Popover, Export Menu, Language */}
      <div className="flex items-center gap-1.5">
        <Popover>
          <PopoverTrigger
            className={
              midiState.connected
                ? "border-good/40 bg-good/15 text-te-ink"
                : "border-te-ink/14 bg-white text-te-ink-2 hover:text-te-ink"
            }
          >
            <span className={`inline-block size-2 rounded-full ${midiState.connected ? "bg-good" : "bg-te-muted/60"}`} />
            <CableIcon className="size-3" />
            <span className="hidden sm:inline">
              {midiState.connected ? "USB MIDI" : locale === "zh-CN" ? "连真机" : "MIDI"}
            </span>
          </PopoverTrigger>

          <PopoverContent align="end" className="space-y-2.5">
            <div className="flex items-center justify-between border-b border-te-ink/10 pb-1.5">
              <PopoverTitle>
                {locale === "zh-CN" ? "浏览器 Web MIDI 直连" : "Chrome Web MIDI Hardware"}
              </PopoverTitle>
              {midiState.connected ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={onDisconnectMidi}
                  className="h-auto px-1 py-0 text-[10px] font-bold text-te-red underline"
                >
                  {locale === "zh-CN" ? "断开" : "Disconnect"}
                </Button>
              ) : null}
            </div>

            {!webMidiManager.isSupported() ? (
              <PopoverDescription>
                {locale === "zh-CN"
                  ? "当前浏览器不支持 Web MIDI API。无实体琴仍可完整使用网页工作站；如需直连 EP-133，请用桌面 Chrome / Edge / Arc 打开。"
                  : "Web MIDI requires desktop Chrome, Edge, or Arc. You can still use the full browser workstation without hardware!"}
              </PopoverDescription>
            ) : (
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => void onConnectMidi()}
                  className="w-full"
                >
                  {midiState.connected
                    ? locale === "zh-CN"
                      ? "重新扫描 USB MIDI 端口"
                      : "Rescan MIDI Ports"
                    : locale === "zh-CN"
                      ? "授权并连接 EP-133 USB MIDI"
                      : "Connect USB MIDI Hardware"}
                </Button>

                {midiState.error ? <p className="text-[11px] text-te-red">{midiState.error}</p> : null}

                <div className="space-y-1">
                  <span className="block font-mono text-[9.5px] font-bold uppercase text-te-muted">MIDI OUT</span>
                  <SelectField
                    aria-label="MIDI OUT"
                    className="w-full"
                    placeholder={midiState.outputs.length ? "Select output..." : "No outputs found"}
                    items={[
                      { value: "", label: midiState.outputs.length ? "Select output..." : "No outputs found" },
                      ...midiState.outputs.map((p) => ({ value: p.id, label: p.name })),
                    ]}
                    value={midiState.selectedOutputId ?? ""}
                    onValueChange={onSelectMidiOutput}
                  />
                </div>

                <div className="space-y-1">
                  <span className="block font-mono text-[9.5px] font-bold uppercase text-te-muted">MIDI IN</span>
                  <SelectField
                    aria-label="MIDI IN"
                    className="w-full"
                    placeholder={midiState.inputs.length ? "Select input..." : "No inputs found"}
                    items={[
                      { value: "", label: midiState.inputs.length ? "Select input..." : "No inputs found" },
                      ...midiState.inputs.map((p) => ({ value: p.id, label: p.name })),
                    ]}
                    value={midiState.selectedInputId ?? ""}
                    onValueChange={onSelectMidiInput}
                  />
                </div>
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
          </PopoverContent>
        </Popover>

        <Menu>
          <MenuTrigger className="gap-1">
            <DownloadIcon className="size-3" />
            <span>{locale === "zh-CN" ? "导出" : "Export"}</span>
            <ChevronDownIcon className="size-3 text-te-muted" />
          </MenuTrigger>

          <MenuContent align="end">
            <MenuItem disabled={renderingWav} onSelect={() => void handleExportWav()}>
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
            </MenuItem>
            <MenuItem onSelect={handleExportMidi}>
              <FileCode2Icon className="size-3.5 text-te-blue" />
              <span>{locale === "zh-CN" ? "导出标准 MIDI (.mid)" : "Export Standard .MID"}</span>
            </MenuItem>
            <MenuItem onSelect={() => void handleCopyNotation()}>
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
            </MenuItem>
          </MenuContent>
        </Menu>

        <Button
          type="button"
          variant="default"
          size="sm"
          onClick={onToggleLocale}
          title="Switch Language"
          className="px-2 text-[10.5px]"
        >
          <GlobeIcon className="size-3 text-te-orange" />
          <span>{locale === "zh-CN" ? "中/EN" : "EN/中"}</span>
        </Button>
      </div>
    </header>
  );
}
