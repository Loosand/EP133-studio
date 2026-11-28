"use client";

import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { AiComposerSidebar } from "@/components/studio/AiComposerSidebar";
import { FloatingHardwareWindow } from "@/components/studio/FloatingHardwareWindow";
import { StudioBeatPanel } from "@/components/studio/StudioBeatPanel";
import { StudioMixerPanel } from "@/components/studio/StudioMixerPanel";
import { StudioSoundsPanel } from "@/components/studio/StudioSoundsPanel";
import { StudioTopbar } from "@/components/studio/StudioTopbar";
import { GuideAtlasPanel } from "@/components/workbench/GuideAtlasPanel";
import { SongWorkbenchPanel } from "@/components/workbench/SongWorkbenchPanel";
import type { Locale } from "@/lib/content";
import { useDemoSequencer } from "@/lib/use-demo-sequencer";
import { type MidiConnectionState, webMidiManager } from "@/lib/web-midi";

type BottomTabId = "mixer" | "sounds" | "text" | "atlas";

function isInputFocused(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
}

export function FullWebStudio() {
  const [locale, setLocale] = useState<Locale>("zh-CN");
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState<BottomTabId>("mixer");
  const [canvasMode, setCanvasMode] = useState<"beat" | "song">("beat");
  const [hardwareOpen, setHardwareOpen] = useState(false);

  const [highlightedPad, setHighlightedPad] = useState<string | null>(null);
  const [midiState, setMidiState] = useState<MidiConnectionState>(() => webMidiManager.getState());
  const [notationDraft, setNotationDraft] = useState("");
  const [notationError, setNotationError] = useState<string | null>(null);

  const seq = useDemoSequencer();

  useEffect(() => {
    setNotationDraft(seq.getNotationText());
  }, [seq]);

  useEffect(() => {
    const offMidi = webMidiManager.onChange(setMidiState);
    webMidiManager.setHardwareNoteHandler((note, _vel, padLabel) => {
      if (padLabel) setHighlightedPad(padLabel);
      void note;
    });
    return () => {
      offMidi();
      webMidiManager.setHardwareNoteHandler(null);
    };
  }, []);

  // Logic Pro style single-key DAW shortcuts: Space (Play), L (Library), X (Mixer/Bottom), K (Hardware)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isInputFocused(e.target)) return;
      if (e.code === "Space") {
        e.preventDefault();
        seq.togglePlay();
      } else if (e.key === "l" || e.key === "L") {
        setLibraryOpen((v) => !v);
      } else if (e.key === "x" || e.key === "X") {
        setBottomOpen((v) => !v);
      } else if (e.key === "k" || e.key === "K") {
        setHardwareOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [seq]);

  const handleConnectMidi = async () => {
    const st = await webMidiManager.connect();
    setMidiState(st);
  };

  const bottomTabs: ReadonlyArray<{ id: BottomTabId; zh: string; en: string }> = [
    { id: "mixer", zh: "混音台", en: "Mixer" },
    { id: "sounds", zh: "音色 & SFX", en: "Sounds & SFX" },
    { id: "text", zh: "文本记号", en: "Notation" },
    { id: "atlas", zh: "66 图标图鉴", en: "66-Icon Atlas" },
  ];

  const selectBottomTab = (id: BottomTabId) => {
    setBottomTab(id);
    setBottomOpen(true);
  };

  const drawerHeightClass =
    bottomTab === "sounds" || bottomTab === "atlas" ? "h-[272px]" : "h-[238px]";

  return (
    <div className="flex min-h-dvh flex-col bg-[#f2f0ea] lg:h-dvh lg:overflow-hidden">
      <StudioTopbar
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === "zh-CN" ? "en" : "zh-CN"))}
        libraryOpen={libraryOpen}
        onToggleLibrary={() => setLibraryOpen((v) => !v)}
        bottomOpen={bottomOpen}
        onToggleBottom={() => setBottomOpen((v) => !v)}
        hardwareOpen={hardwareOpen}
        onToggleHardware={() => setHardwareOpen((v) => !v)}
        playing={seq.playing}
        loop={seq.loop}
        bars={seq.bars}
        bpm={seq.bpm}
        swing={seq.swing}
        currentStep={seq.currentStep}
        totalSteps={seq.totalSteps}
        patternName={seq.patternName}
        tracks={seq.tracks}
        midiState={midiState}
        onConnectMidi={handleConnectMidi}
        onDisconnectMidi={() => webMidiManager.disconnect()}
        onSelectMidiInput={(id) => webMidiManager.selectInput(id || null)}
        onSelectMidiOutput={(id) => webMidiManager.selectOutput(id || null)}
        onTogglePlay={seq.togglePlay}
        onRewind={seq.rewind}
        onToggleLoop={seq.toggleLoop}
        onChangeBpm={seq.setBpm}
        getNotationText={seq.getNotationText}
      />

      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Left: Collapsible Logic Library & AI Drawer */}
        {libraryOpen ? (
          <aside className="flex w-full shrink-0 flex-col border-b border-te-ink/12 bg-white lg:w-[268px] lg:min-h-0 lg:border-b-0 lg:border-r">
            <AiComposerSidebar
              locale={locale}
              presetId={seq.presetId}
              library={seq.library}
              onSelectPreset={seq.selectPreset}
              onApplyNotationText={seq.applyNotationText}
              onLoadFromLibrary={seq.loadFromLibrary}
              onDeleteFromLibrary={seq.deleteFromLibrary}
            />
          </aside>
        ) : null}

        {/* Right / Main Split: Primary Tracks Canvas + Collapsible Bottom Drawer */}
        <div className="flex min-w-0 flex-1 flex-col min-h-0">
          {/* Top Stage: Sequencer or Song Arranger */}
          <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#faf9f6]">
            {canvasMode === "beat" ? (
              <StudioBeatPanel
                locale={locale}
                playing={seq.playing}
                currentStep={seq.currentStep}
                canvasMode={canvasMode}
                onChangeCanvasMode={setCanvasMode}
                patternName={seq.patternName}
                onChangePatternName={seq.setPatternName}
                bpm={seq.bpm}
                swing={seq.swing}
                bars={seq.bars}
                totalSteps={seq.totalSteps}
                tracks={seq.tracks}
                highlightedPad={highlightedPad}
                onHighlightPad={setHighlightedPad}
                onChangeSwing={seq.setSwing}
                onChangeBars={seq.setBars}
                onUpdateStep={seq.updateStep}
                onToggleMute={seq.toggleMute}
                onToggleSolo={seq.toggleSolo}
                onAddTrack={seq.addTrack}
                onRemoveTrack={seq.removeTrack}
                onSaveToLibrary={seq.saveToLibrary}
              />
            ) : (
              <div className="flex flex-1 flex-col min-h-0">
                <div className="shrink-0 flex items-center justify-between border-b border-te-ink/10 bg-white px-4 py-2">
                  <div className="flex items-center gap-0.5 rounded-[5px] border border-te-ink/12 bg-paper-2 p-0.5 font-mono text-[10.5px] font-bold">
                    <button
                      type="button"
                      onClick={() => setCanvasMode("beat")}
                      className="rounded-[3px] px-2.5 py-0.5 text-te-ink-2 hover:text-te-ink cursor-pointer"
                    >
                      {locale === "zh-CN" ? "步进音序" : "Sequencer"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCanvasMode("song")}
                      className="rounded-[3px] bg-te-ink px-2.5 py-0.5 text-paper cursor-pointer"
                    >
                      {locale === "zh-CN" ? "段落编曲" : "Arranger"}
                    </button>
                  </div>
                  <span className="font-mono text-[10.5px] text-te-muted">
                    {locale === "zh-CN" ? "Song 多段落结构编排" : "Song Arrangement Sections"}
                  </span>
                </div>
                <div className="thin-scroll flex-1 overflow-y-auto p-4">
                  <SongWorkbenchPanel locale={locale} bpm={seq.bpm} isGuide={false} />
                </div>
              </div>
            )}
          </main>

          {/* Bottom: Logic-style Collapsible Drawer (Mixer / Sounds / Notation / Atlas) */}
          <section className="shrink-0 flex flex-col border-t border-te-ink/14 bg-white">
            <div className="flex h-9 shrink-0 items-center justify-between border-b border-te-ink/10 bg-[#f4f2ec] px-3.5">
              <div className="flex items-center gap-4">
                {bottomTabs.map((t) => {
                  const active = bottomOpen && bottomTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectBottomTab(t.id)}
                      className={`-mb-px border-b-2 py-2 font-mono text-[11px] transition-colors cursor-pointer ${
                        active
                          ? "border-te-ink font-bold text-te-ink"
                          : "border-transparent font-medium text-te-muted hover:text-te-ink"
                      }`}
                    >
                      {locale === "zh-CN" ? t.zh : t.en}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <kbd className="hidden sm:inline rounded-[3px] border border-te-ink/12 bg-white px-1.5 py-0.5 font-mono text-[9.5px] text-te-muted">
                  X
                </kbd>
                <button
                  type="button"
                  aria-expanded={bottomOpen}
                  onClick={() => setBottomOpen((v) => !v)}
                  title={locale === "zh-CN" ? "展开 / 收起底部面板" : "Toggle Bottom Drawer"}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-te-ink/14 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-te-ink-2 hover:text-te-ink cursor-pointer"
                >
                  {bottomOpen ? <ChevronDownIcon className="size-3.5" /> : <ChevronUpIcon className="size-3.5" />}
                  <span className="hidden sm:inline">
                    {bottomOpen ? (locale === "zh-CN" ? "收起" : "Hide") : locale === "zh-CN" ? "展开" : "Show"}
                  </span>
                </button>
              </div>
            </div>

            {bottomOpen ? (
              <div className={`${drawerHeightClass} min-h-0 overflow-hidden`}>
                {bottomTab === "mixer" ? (
                  <StudioMixerPanel
                    locale={locale}
                    tracks={seq.tracks}
                    bpm={seq.bpm}
                    onUpdateTrackGain={seq.updateTrackGain}
                    onToggleMute={seq.toggleMute}
                    onToggleSolo={seq.toggleSolo}
                  />
                ) : null}

                {bottomTab === "sounds" ? (
                  <div className="thin-scroll h-full overflow-y-auto p-3.5 bg-[#faf9f6]">
                    <StudioSoundsPanel locale={locale} isGuide={false} />
                  </div>
                ) : null}

                {bottomTab === "text" ? (
                  <div className="flex h-full flex-col gap-2 bg-[#faf9f6] p-3.5">
                    <textarea
                      value={notationDraft}
                      onChange={(e) => {
                        setNotationDraft(e.currentTarget.value);
                        setNotationError(null);
                      }}
                      spellCheck={false}
                      className="pattern-textarea min-h-0 flex-1"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-te-red">{notationError ?? ""}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const err = seq.applyNotationText(notationDraft, false);
                          setNotationError(err);
                        }}
                        className="te-key bg-te-orange px-3 py-1 font-mono text-xs font-bold text-te-ink cursor-pointer"
                      >
                        {locale === "zh-CN" ? "应用记号到步进网格" : "Apply Notation"}
                      </button>
                    </div>
                  </div>
                ) : null}

                {bottomTab === "atlas" ? (
                  <div className="thin-scroll h-full overflow-y-auto p-3.5 bg-[#faf9f6]">
                    <GuideAtlasPanel locale={locale} />
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        </div>
      </div>

      {/* Floating Draggable EP-133 Hardware Instrument Window (shortcut: K) */}
      <FloatingHardwareWindow
        open={hardwareOpen}
        onClose={() => setHardwareOpen(false)}
        locale={locale}
        playing={seq.playing}
        loop={seq.loop}
        bpm={seq.bpm}
        swing={seq.swing}
        presetId={seq.presetId}
        currentStep={seq.currentStep}
        midiConnectedName={midiState.deviceName}
        highlightedPad={highlightedPad}
        onHighlightPad={setHighlightedPad}
        onTogglePlay={seq.togglePlay}
        onToggleLoop={seq.toggleLoop}
        onChangeBpm={seq.setBpm}
        onChangeSwing={seq.setSwing}
        onSelectPreset={(id) => seq.selectPreset(id, false)}
        onRecordPadHit={seq.recordPadHit}
        onNavigateWorkbenchTab={(tab) => {
          if (tab === "song") setCanvasMode("song");
          else if (tab === "sounds") selectBottomTab("sounds");
          else if (tab === "guide") selectBottomTab("atlas");
          else setCanvasMode("beat");
        }}
      />
    </div>
  );
}
