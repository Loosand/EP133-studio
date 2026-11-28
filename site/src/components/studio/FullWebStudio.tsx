"use client";

import { useEffect, useState } from "react";
import { HeroEp133Unit } from "@/components/HeroEp133Unit";
import type { WorkbenchTabId } from "@/components/InteractiveWorkbench";
import { AiComposerSidebar } from "@/components/studio/AiComposerSidebar";
import { StudioBeatPanel } from "@/components/studio/StudioBeatPanel";
import { StudioSoundsPanel } from "@/components/studio/StudioSoundsPanel";
import { StudioTopbar } from "@/components/studio/StudioTopbar";
import { GuideAtlasPanel } from "@/components/workbench/GuideAtlasPanel";
import { SongWorkbenchPanel } from "@/components/workbench/SongWorkbenchPanel";
import type { Locale } from "@/lib/content";
import { useDemoSequencer } from "@/lib/use-demo-sequencer";
import { type MidiConnectionState, webMidiManager } from "@/lib/web-midi";

export function FullWebStudio() {
  const [locale, setLocale] = useState<Locale>("zh-CN");
  const [activeTab, setActiveTab] = useState<WorkbenchTabId>("beat");
  const [isGuide, setIsGuide] = useState(true);
  const [aiOpen, setAiOpen] = useState(true);
  const [highlightedPad, setHighlightedPad] = useState<string | null>(null);
  const [midiState, setMidiState] = useState<MidiConnectionState>(() => webMidiManager.getState());

  const seq = useDemoSequencer();

  useEffect(() => {
    const offMidi = webMidiManager.onChange(setMidiState);
    webMidiManager.setHardwareNoteHandler((note, _vel, padLabel) => {
      if (padLabel) setHighlightedPad(padLabel);
      // Optional visual highlight; recording handled by HeroEp133Unit or pad trigger.
      void note;
    });
    return () => {
      offMidi();
      webMidiManager.setHardwareNoteHandler(null);
    };
  }, []);

  const handleConnectMidi = async () => {
    const st = await webMidiManager.connect();
    setMidiState(st);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-ground lg:h-dvh lg:overflow-hidden">
      <StudioTopbar
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === "zh-CN" ? "en" : "zh-CN"))}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        isGuide={isGuide}
        onToggleGuide={() => setIsGuide((v) => !v)}
        aiOpen={aiOpen}
        onToggleAi={() => setAiOpen((v) => !v)}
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
        onToggleLoop={seq.toggleLoop}
        onChangeBars={seq.setBars}
        getNotationText={seq.getNotationText}
      />

      <main
        className={`mx-auto grid w-full max-w-[1600px] flex-1 gap-3.5 p-3.5 lg:min-h-0 ${
          aiOpen
            ? "lg:grid-cols-[364px_minmax(0,1fr)_272px] xl:grid-cols-[408px_minmax(0,1fr)_296px]"
            : "lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)]"
        }`}
      >
        {/* Left: 1:1 Tactile EP-133 Hardware Deck */}
        <section className="thin-scroll lg:overflow-y-auto pr-0.5">
          <HeroEp133Unit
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
            onNavigateWorkbenchTab={setActiveTab}
          />
        </section>

        {/* Center: Multi-Bar Step Sequencer / Song / Custom Sounds / Atlas */}
        <section className="thin-scroll min-w-0 lg:overflow-y-auto pr-0.5">
          {activeTab === "beat" ? (
            <StudioBeatPanel
              locale={locale}
              isGuide={isGuide}
              patternName={seq.patternName}
              onChangePatternName={seq.setPatternName}
              bpm={seq.bpm}
              swing={seq.swing}
              bars={seq.bars}
              totalSteps={seq.totalSteps}
              tracks={seq.tracks}
              library={seq.library}
              highlightedPad={highlightedPad}
              onHighlightPad={setHighlightedPad}
              onChangeBpm={seq.setBpm}
              onChangeSwing={seq.setSwing}
              onChangeBars={seq.setBars}
              onUpdateStep={seq.updateStep}
              onToggleMute={seq.toggleMute}
              onToggleSolo={seq.toggleSolo}
              onAddTrack={seq.addTrack}
              onRemoveTrack={seq.removeTrack}
              onApplyNotationText={(txt) => seq.applyNotationText(txt, false)}
              onSaveToLibrary={seq.saveToLibrary}
              onLoadFromLibrary={seq.loadFromLibrary}
              onDeleteFromLibrary={seq.deleteFromLibrary}
            />
          ) : null}

          {activeTab === "song" ? <SongWorkbenchPanel locale={locale} bpm={seq.bpm} isGuide={isGuide} /> : null}

          {activeTab === "sounds" ? <StudioSoundsPanel locale={locale} isGuide={isGuide} /> : null}

          {activeTab === "guide" ? <GuideAtlasPanel locale={locale} /> : null}
        </section>

        {/* Right: Collapsible AI Composer Sidebar */}
        {aiOpen ? (
          <section className="min-w-0 lg:min-h-0">
            <AiComposerSidebar
              locale={locale}
              presetId={seq.presetId}
              onSelectPreset={seq.selectPreset}
              onApplyNotationText={seq.applyNotationText}
            />
          </section>
        ) : null}
      </main>
    </div>
  );
}
