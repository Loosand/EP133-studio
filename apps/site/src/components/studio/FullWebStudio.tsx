"use client";

import { ChevronDownIcon, ChevronUpIcon, PanelLeftOpenIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AiComposerSidebar } from "@/components/studio/AiComposerSidebar";
import { FloatingHardwareWindow } from "@/components/studio/FloatingHardwareWindow";
import { StudioBeatPanel } from "@/components/studio/StudioBeatPanel";
import { StudioMixerPanel } from "@/components/studio/StudioMixerPanel";
import { StudioSoundsPanel } from "@/components/studio/StudioSoundsPanel";
import { StudioTopbar } from "@/components/studio/StudioTopbar";
import { Button } from "@ep133/ui/button";
import { Textarea } from "@ep133/ui/input";
import { Resizable, ResizableHandle, ResizablePanel } from "@ep133/ui/resizable";
import { SegmentedControl, SegmentedControlItem } from "@ep133/ui/segmented-control";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ep133/ui/tabs";
import { GuideAtlasPanel } from "@/components/workbench/GuideAtlasPanel";
import { SongWorkbenchPanel } from "@/components/workbench/SongWorkbenchPanel";
import type { Locale } from "@/lib/content";
import { useDemoSequencer } from "@/lib/use-demo-sequencer";
import { type MidiConnectionState, webMidiManager } from "@/lib/web-midi";

type BottomTabId = "mixer" | "sounds" | "text" | "atlas";

const LAYOUT_PREFS_KEY = "ep133_studio_layout_v1";

interface StudioLayoutPrefs {
  libraryOpen: boolean;
  bottomOpen: boolean;
  bottomTab: BottomTabId;
  hardwareOpen: boolean;
  hardwarePos: { x: number; y: number } | null;
}

function isInputFocused(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
}

export function FullWebStudio() {
  const [locale, setLocale] = useState<Locale>("zh-CN");
  const [prefsReady, setPrefsReady] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState<BottomTabId>("mixer");
  const [canvasMode, setCanvasMode] = useState<"beat" | "song">("beat");
  const [hardwareOpen, setHardwareOpen] = useState(true);
  const [hardwarePos, setHardwarePos] = useState<{ x: number; y: number } | null>(null);

  const [highlightedPad, setHighlightedPad] = useState<string | null>(null);
  const [midiState, setMidiState] = useState<MidiConnectionState>(() => webMidiManager.getState());
  const [notationDraft, setNotationDraft] = useState("");
  const [notationError, setNotationError] = useState<string | null>(null);

  const seq = useDemoSequencer();

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LAYOUT_PREFS_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<StudioLayoutPrefs>;
        if (typeof saved.libraryOpen === "boolean") setLibraryOpen(saved.libraryOpen);
        if (typeof saved.bottomOpen === "boolean") setBottomOpen(saved.bottomOpen);
        if (saved.bottomTab && ["mixer", "sounds", "text", "atlas"].includes(saved.bottomTab)) {
          setBottomTab(saved.bottomTab);
        }
        if (typeof saved.hardwareOpen === "boolean") setHardwareOpen(saved.hardwareOpen);
        if (
          saved.hardwarePos &&
          typeof saved.hardwarePos.x === "number" &&
          typeof saved.hardwarePos.y === "number"
        ) {
          setHardwarePos(saved.hardwarePos);
        }
      }
    } catch {
      // Ignore storage errors in restricted browsing modes.
    } finally {
      setPrefsReady(true);
    }
  }, []);

  useEffect(() => {
    if (!prefsReady) return;
    try {
      const payload: StudioLayoutPrefs = {
        libraryOpen,
        bottomOpen,
        bottomTab,
        hardwareOpen,
        hardwarePos,
      };
      window.localStorage.setItem(LAYOUT_PREFS_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors.
    }
  }, [prefsReady, libraryOpen, bottomOpen, bottomTab, hardwareOpen, hardwarePos]);

  useEffect(() => {
    setNotationDraft(seq.getNotationText());
  }, [seq.bpm, seq.swing, seq.tracks, seq.getNotationText]);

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
  }, [seq.togglePlay]);

  const handleConnectMidi = useCallback(async () => {
    const st = await webMidiManager.connect();
    setMidiState(st);
  }, []);

  const handleCloseHardware = useCallback(() => setHardwareOpen(false), []);
  const handleCollapseLibrary = useCallback(() => setLibraryOpen(false), []);
  const handleExpandLibrary = useCallback(() => setLibraryOpen(true), []);
  const handleSelectPresetNoAuto = useCallback((id: string) => seq.selectPreset(id, false), [seq.selectPreset]);
  const handleNavigateFromHardware = useCallback((tab: "beat" | "song" | "sounds" | "guide") => {
    if (tab === "song") setCanvasMode("song");
    else if (tab === "sounds") {
      setBottomTab("sounds");
      setBottomOpen(true);
    } else if (tab === "guide") {
      setBottomTab("atlas");
      setBottomOpen(true);
    } else {
      setCanvasMode("beat");
    }
  }, []);

  const bottomTabs: ReadonlyArray<{ id: BottomTabId; zh: string; en: string }> = [
    { id: "mixer", zh: "混音台", en: "Mixer" },
    { id: "sounds", zh: "音色 & SFX", en: "Sounds & SFX" },
    { id: "text", zh: "文本记号", en: "Notation" },
    { id: "atlas", zh: "66 图标图鉴", en: "66-Icon Atlas" },
  ];

  const mainWorkspace =
    canvasMode === "beat" ? (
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
          <SegmentedControl<"beat" | "song">
            value={canvasMode}
            onValueChange={(v) => {
              if (v === "beat" || v === "song") setCanvasMode(v);
            }}
          >
            <SegmentedControlItem value="beat">{locale === "zh-CN" ? "步进音序" : "Sequencer"}</SegmentedControlItem>
            <SegmentedControlItem value="song">{locale === "zh-CN" ? "段落编曲" : "Arranger"}</SegmentedControlItem>
          </SegmentedControl>
          <span className="font-mono text-[10.5px] text-te-muted">
            {locale === "zh-CN" ? "Song 多段落结构编排" : "Song Arrangement Sections"}
          </span>
        </div>
        <div className="thin-scroll flex-1 overflow-y-auto p-4">
          <SongWorkbenchPanel locale={locale} bpm={seq.bpm} isGuide={false} />
        </div>
      </div>
    );

  return (
    <div className="flex min-h-dvh flex-col bg-[#f2f0ea] lg:h-dvh lg:overflow-hidden">
      <StudioTopbar
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === "zh-CN" ? "en" : "zh-CN"))}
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
        {/* Left: Self-contained Collapsible Library & AI Sidebar */}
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
              onCollapse={handleCollapseLibrary}
            />
          </aside>
        ) : (
          <aside className="flex shrink-0 items-center justify-start border-b border-te-ink/12 bg-[#f5f4f0] px-2.5 py-1.5 lg:w-10 lg:flex-col lg:border-b-0 lg:border-r lg:px-0 lg:pt-2.5">
            <Button
              type="button"
              variant="default"
              size="icon-sm"
              onClick={handleExpandLibrary}
              title={locale === "zh-CN" ? "展开音色 & 曲库侧边栏 (快捷键 L)" : "Expand Library Sidebar (L)"}
              aria-label={locale === "zh-CN" ? "展开侧边栏" : "Expand Sidebar"}
            >
              <PanelLeftOpenIcon className="size-4" />
            </Button>
          </aside>
        )}

        {/* Right / Main Split: Resizable Tracks Canvas + Unified Bottom Drawer */}
        {bottomOpen ? (
          <Resizable
            orientation="vertical"
            autoSaveId="ep133-studio-split-v1"
            className="min-w-0 flex-1 min-h-0"
          >
            <ResizablePanel id="tracks" minSize="26%" className="flex flex-col bg-[#faf9f6]">
              {mainWorkspace}
            </ResizablePanel>

            <ResizableHandle
              aria-label={locale === "zh-CN" ? "上下拖拽调整底部面板高度" : "Drag to resize bottom drawer"}
              title={locale === "zh-CN" ? "上下拖拽拉高/调低 · 支持键盘上下微调" : "Drag to resize · Arrow keys adjust"}
            />

            <ResizablePanel
              id="drawer"
              defaultSize="38%"
              minSize="22%"
              maxSize="68%"
              className="flex flex-col border-t border-te-ink/14 bg-white"
            >
              <Tabs
                value={bottomTab}
                onValueChange={(next) => {
                  if (next) setBottomTab(next as BottomTabId);
                }}
                className="flex h-full min-h-0 flex-col"
              >
                <div className="flex h-9 shrink-0 items-center justify-between border-b border-te-ink/10 bg-[#f4f2ec] px-3.5">
                  <TabsList variant="underline">
                    {bottomTabs.map((t) => (
                      <TabsTab key={t.id} value={t.id} variant="underline">
                        {locale === "zh-CN" ? t.zh : t.en}
                      </TabsTab>
                    ))}
                  </TabsList>

                  <div className="flex items-center gap-2">
                    <kbd className="hidden sm:inline rounded-[3px] border border-te-ink/12 bg-white px-1.5 py-0.5 font-mono text-[9.5px] text-te-muted">
                      X
                    </kbd>
                    <Button
                      type="button"
                      variant="default"
                      size="xs"
                      aria-expanded={true}
                      onClick={() => setBottomOpen(false)}
                      title={locale === "zh-CN" ? "收起底部面板" : "Hide Bottom Drawer"}
                    >
                      <ChevronDownIcon className="size-3.5" />
                      <span className="hidden sm:inline">{locale === "zh-CN" ? "收起" : "Hide"}</span>
                    </Button>
                  </div>
                </div>

                <TabsPanel value="mixer" className="min-h-0 flex-1 overflow-hidden">
                  <StudioMixerPanel
                    locale={locale}
                    tracks={seq.tracks}
                    bpm={seq.bpm}
                    onUpdateTrackGain={seq.updateTrackGain}
                    onToggleMute={seq.toggleMute}
                    onToggleSolo={seq.toggleSolo}
                  />
                </TabsPanel>

                <TabsPanel value="sounds" className="thin-scroll min-h-0 flex-1 overflow-y-auto bg-[#faf9f6] p-3.5">
                  <StudioSoundsPanel locale={locale} isGuide={false} />
                </TabsPanel>

                <TabsPanel value="text" className="flex min-h-0 flex-1 flex-col gap-2 bg-[#faf9f6] p-3.5">
                  <Textarea
                    variant="notation"
                    value={notationDraft}
                    onChange={(e) => {
                      setNotationDraft(e.currentTarget.value);
                      setNotationError(null);
                    }}
                    spellCheck={false}
                    className="min-h-0 flex-1"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-te-red">{notationError ?? ""}</span>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const err = seq.applyNotationText(notationDraft, false);
                        setNotationError(err);
                      }}
                    >
                      {locale === "zh-CN" ? "应用记号到步进网格" : "Apply Notation"}
                    </Button>
                  </div>
                </TabsPanel>

                <TabsPanel value="atlas" className="thin-scroll min-h-0 flex-1 overflow-y-auto bg-[#faf9f6] p-3.5">
                  <GuideAtlasPanel locale={locale} />
                </TabsPanel>
              </Tabs>
            </ResizablePanel>
          </Resizable>
        ) : (
          <div className="flex min-w-0 flex-1 flex-col min-h-0">
            <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#faf9f6]">{mainWorkspace}</main>

            <section className="flex h-9 shrink-0 items-center justify-between border-t border-te-ink/14 bg-[#f4f2ec] px-3.5">
              <div className="flex items-center gap-4">
                {bottomTabs.map((t) => (
                  <Button
                    key={t.id}
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setBottomTab(t.id);
                      setBottomOpen(true);
                    }}
                    className="px-1 font-mono text-[11px] font-medium text-te-muted hover:bg-transparent hover:text-te-ink"
                  >
                    {locale === "zh-CN" ? t.zh : t.en}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <kbd className="hidden sm:inline rounded-[3px] border border-te-ink/12 bg-white px-1.5 py-0.5 font-mono text-[9.5px] text-te-muted">
                  X
                </kbd>
                <Button
                  type="button"
                  variant="default"
                  size="xs"
                  aria-expanded={false}
                  onClick={() => setBottomOpen(true)}
                  title={locale === "zh-CN" ? "展开底部面板" : "Show Bottom Drawer"}
                >
                  <ChevronUpIcon className="size-3.5" />
                  <span className="hidden sm:inline">{locale === "zh-CN" ? "展开" : "Show"}</span>
                </Button>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Floating Draggable EP-133 Hardware Instrument Window (open by default on first visit; remembers user pref) */}
      <FloatingHardwareWindow
        open={prefsReady && hardwareOpen}
        onClose={handleCloseHardware}
        initialPos={hardwarePos}
        onPosChange={setHardwarePos}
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
        onSelectPreset={handleSelectPresetNoAuto}
        onRecordPadHit={seq.recordPadHit}
        onNavigateWorkbenchTab={handleNavigateFromHardware}
      />
    </div>
  );
}
