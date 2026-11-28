"use client";

import { PlayIcon, RepeatIcon, SquareIcon } from "lucide-react";
import { BeatWorkbenchPanel } from "@/components/workbench/BeatWorkbenchPanel";
import { GuideAtlasPanel } from "@/components/workbench/GuideAtlasPanel";
import { SongWorkbenchPanel } from "@/components/workbench/SongWorkbenchPanel";
import { SoundsWorkbenchPanel } from "@/components/workbench/SoundsWorkbenchPanel";
import type { Locale } from "@/lib/content";
import type { DemoTrack } from "@/lib/demo-studio";

export type WorkbenchTabId = "beat" | "song" | "sounds" | "guide";

export interface InteractiveWorkbenchProps {
  locale: Locale;
  activeTab: WorkbenchTabId;
  onChangeTab: (tab: WorkbenchTabId) => void;
  isGuide: boolean;
  onToggleGuide: () => void;
  playing: boolean;
  loop: boolean;
  bpm: number;
  swing: number;
  currentStep: number;
  presetId: string;
  patternName: string;
  tracks: DemoTrack[];
  highlightedPad: string | null;
  onHighlightPad: (pad: string | null) => void;
  onTogglePlay: () => void;
  onToggleLoop: () => void;
  onSelectPreset: (id: string, autoPlay?: boolean) => void;
  onChangeBpm: (next: number) => void;
  onChangeSwing: (next: number) => void;
  onUpdateStep: (trackIdx: number, stepIdx: number, nextSym: string) => void;
}

export function InteractiveWorkbench({
  locale,
  activeTab,
  onChangeTab,
  isGuide,
  onToggleGuide,
  playing,
  loop,
  bpm,
  swing,
  currentStep,
  presetId,
  patternName,
  tracks,
  highlightedPad,
  onHighlightPad,
  onTogglePlay,
  onToggleLoop,
  onSelectPreset,
  onChangeBpm,
  onChangeSwing,
  onUpdateStep,
}: InteractiveWorkbenchProps) {
  const tabs: ReadonlyArray<{ id: WorkbenchTabId; labelZh: string; labelEn: string }> = [
    { id: "beat", labelZh: "节拍 Beat", labelEn: "Beat" },
    { id: "song", labelZh: "编曲 Song", labelEn: "Song" },
    { id: "sounds", labelZh: "音色 Sounds", labelEn: "Sounds" },
    { id: "guide", labelZh: "图鉴 Atlas", labelEn: "Guide Atlas" },
  ];

  const totalSteps = Math.max(16, tracks[0]?.symbols.length ?? 16);
  const bar = Math.floor(currentStep / 16) + 1;
  const beat = Math.floor((currentStep % 16) / 4) + 1;
  const barBeat = `${bar}.${beat}`;
  const progressPct = playing ? Math.round(((currentStep + 1) / totalSteps) * 100) : 0;

  return (
    <div className="te-card overflow-hidden bg-ground">
      {/* Authentic Single-Row KOII Studio Topbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-te-ink/15 bg-te-chassis/90 px-3 py-2">
        {/* Left: EP Keycap + Workspace View Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 select-none">
            <span className="inline-flex size-6 items-center justify-center rounded-[5px] border border-te-ink/25 bg-te-orange font-mono text-[10px] font-black text-te-ink shadow-te-key">
              EP
            </span>
            <div className="hidden sm:block leading-none">
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-te-ink">
                K.O. II
              </div>
              <div className="font-mono text-[8px] uppercase tracking-[0.1em] text-te-muted">
                EP-133 STUDIO
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1 rounded-[6px] border border-te-ink/12 bg-paper-2 p-0.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`rounded-[4px] px-2.5 py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                  activeTab === t.id ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
                }`}
              >
                {locale === "zh-CN" ? t.labelZh : t.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* Center: Transport + Now Playing Progress Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className={`te-key inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer ${
              playing ? "bg-te-ink text-paper" : "bg-te-orange text-te-ink"
            }`}
          >
            {playing ? <SquareIcon className="size-3 fill-current" /> : <PlayIcon className="size-3 fill-current" />}
            {playing ? (locale === "zh-CN" ? "停止" : "Stop") : locale === "zh-CN" ? "播放 Pattern" : "Pattern"}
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
            {locale === "zh-CN" ? "循环" : "Loop"}
          </button>

          {/* Now Playing Stripe Bar */}
          <div className="hidden md:flex items-center gap-2 rounded-[5px] border border-te-ink/15 bg-paper px-2.5 py-1 min-w-[165px]">
            <div className="h-2 w-16 overflow-hidden rounded-[2px] border border-te-ink/20 bg-paper-2">
              <div
                className={playing ? "h-full np-fill-active transition-[width] duration-75" : "h-full bg-paper-3"}
                style={{ width: `${playing ? progressPct : 0}%` }}
              />
            </div>
            <span className="font-mono text-[10px] font-bold text-te-ink">
              {playing ? `BAR ${barBeat} · ${Math.round(bpm)}` : `IDLE · ${Math.round(bpm)} BPM`}
            </span>
          </div>
        </div>

        {/* Right: Guide / Pro Toggle */}
        <div className="flex items-center gap-1.5">
          <span className="hidden xl:inline-block rounded-[4px] border border-te-ink/15 bg-paper px-2 py-0.5 font-mono text-[9.5px] font-bold text-te-ink-2">
            SIM · WEBAUDIO
          </span>
          <button
            type="button"
            aria-pressed={isGuide}
            onClick={onToggleGuide}
            className={`te-key px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer ${
              isGuide ? "bg-te-orange-soft text-te-ink" : "bg-te-ink text-paper"
            }`}
          >
            {locale === "zh-CN" ? (isGuide ? "新手模式" : "专业模式") : isGuide ? "Guide Mode" : "Pro Mode"}
          </button>
        </div>
      </div>

      {/* Interactive Content Canvas */}
      <div className="p-3 sm:p-4">
        {activeTab === "beat" ? (
          <BeatWorkbenchPanel
            locale={locale}
            isGuide={isGuide}
            presetId={presetId}
            patternName={patternName}
            bpm={bpm}
            swing={swing}
            playing={playing}
            tracks={tracks}
            highlightedPad={highlightedPad}
            onHighlightPad={onHighlightPad}
            onSelectPreset={onSelectPreset}
            onChangeBpm={onChangeBpm}
            onChangeSwing={onChangeSwing}
            onUpdateStep={onUpdateStep}
          />
        ) : null}

        {activeTab === "song" ? <SongWorkbenchPanel locale={locale} bpm={bpm} isGuide={isGuide} /> : null}

        {activeTab === "sounds" ? <SoundsWorkbenchPanel locale={locale} isGuide={isGuide} /> : null}

        {activeTab === "guide" ? <GuideAtlasPanel locale={locale} /> : null}
      </div>
    </div>
  );
}
