import { Button, PlainButton } from "@ep133/ui/button";
import { Checkbox } from "@ep133/ui/checkbox";
import { Input } from "@ep133/ui/input";
import { SelectField } from "@ep133/ui/select";
import { Slider } from "@ep133/ui/slider";
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from "@ep133/ui/tabs";
import { useCallback, useEffect, useRef, useState } from "react";
import { getPreviewOutput } from "@/audio/preview-output";
import { DesignControls } from "@/components/sounds/DesignControls";
import { drawSpectrogram, drawSpectrum, drawWave } from "@/components/sounds/design-draw";
import { KitTab } from "@/components/sounds/KitTab";
import { SampleTab } from "@/components/sounds/SampleTab";
import { useConfirmAction } from "@/components/sounds/use-confirm-action";
import { type DesignerTab, LOCK_CHOICES, useDesignerStore } from "@/stores/designer-store";
import { useI18n } from "@/stores/i18n-store";
import { useStudioStore } from "@/stores/studio-store";

function formatDb(value: number): string {
  return value.toFixed(1);
}

function variationKey(name: string, layersLen: number, firstPitch: number): string {
  return `${name}:${layersLen}:${firstPitch}`;
}

export function SoundDesigner() {
  const { locale, messages } = useI18n();
  const isZh = locale === "zh-CN";
  const isSoundsView = useStudioStore((s) => s.view === "sounds");

  const loaded = useDesignerStore((s) => s.loaded);
  const loading = useDesignerStore((s) => s.loading);
  const schema = useDesignerStore((s) => s.schema);
  const library = useDesignerStore((s) => s.library);
  const tab = useDesignerStore((s) => s.tab);
  const design = useDesignerStore((s) => s.design);
  const layerKeys = useDesignerStore((s) => s.layerKeys);
  const effectKeys = useDesignerStore((s) => s.effectKeys);
  const lfoKeys = useDesignerStore((s) => s.lfoKeys);
  const savedName = useDesignerStore((s) => s.savedName);
  const preview = useDesignerStore((s) => s.preview);
  const previewBuffer = useDesignerStore((s) => s.previewBuffer);
  const rendering = useDesignerStore((s) => s.rendering);
  const playing = useDesignerStore((s) => s.playing);
  const hold = useDesignerStore((s) => s.hold);
  const uploading = useDesignerStore((s) => s.uploading);
  const statusText = useDesignerStore((s) => s.statusText);
  const variations = useDesignerStore((s) => s.variations);
  const varyAmount = useDesignerStore((s) => s.varyAmount);
  const varyLocks = useDesignerStore((s) => s.varyLocks);
  const morphTarget = useDesignerStore((s) => s.morphTarget);
  const morphT = useDesignerStore((s) => s.morphT);
  const outputs = useDesignerStore((s) => s.outputs);
  const selectedSinkId = useDesignerStore((s) => s.selectedSinkId);

  const subscribeEvents = useDesignerStore((s) => s.subscribeEvents);
  const loadInitial = useDesignerStore((s) => s.loadInitial);
  const setTab = useDesignerStore((s) => s.setTab);
  const startFrom = useDesignerStore((s) => s.startFrom);
  const openDesign = useDesignerStore((s) => s.openDesign);
  const setDesignName = useDesignerStore((s) => s.setDesignName);
  const updateDesign = useDesignerStore((s) => s.updateDesign);
  const playPreview = useDesignerStore((s) => s.playPreview);
  const stopPreview = useDesignerStore((s) => s.stopPreview);
  const setHold = useDesignerStore((s) => s.setHold);
  const soloLayer = useDesignerStore((s) => s.soloLayer);
  const selectSink = useDesignerStore((s) => s.selectSink);
  const saveDesign = useDesignerStore((s) => s.saveDesign);
  const deleteSavedDesign = useDesignerStore((s) => s.deleteSavedDesign);
  const varyDesign = useDesignerStore((s) => s.varyDesign);
  const setVaryAmount = useDesignerStore((s) => s.setVaryAmount);
  const toggleVaryLock = useDesignerStore((s) => s.toggleVaryLock);
  const auditionVariation = useDesignerStore((s) => s.auditionVariation);
  const setMorphTarget = useDesignerStore((s) => s.setMorphTarget);
  const setMorphT = useDesignerStore((s) => s.setMorphT);
  const morphDesign = useDesignerStore((s) => s.morphDesign);
  const uploadDesign = useDesignerStore((s) => s.uploadDesign);

  const [uploadSlot, setUploadSlot] = useState("");
  const [varying, setVarying] = useState(false);
  const [scopeMode, setScopeMode] = useState<"all" | "wave" | "spec" | "gram">("all");
  const waveRef = useRef<HTMLCanvasElement | null>(null);
  const specRef = useRef<HTMLCanvasElement | null>(null);
  const gramRef = useRef<HTMLCanvasElement | null>(null);

  const { isConfirming, confirmOrRun } = useConfirmAction();

  useEffect(() => {
    return subscribeEvents();
  }, [subscribeEvents]);

  useEffect(() => {
    if (isSoundsView && !loaded && !loading) {
      void loadInitial();
    }
  }, [isSoundsView, loaded, loading, loadInitial]);

  const drawScopes = useCallback(() => {
    if (!preview) return;
    const settings = preview.device.settings;
    const loopStart = Number(settings["sound.loopstart"] ?? -1);
    const loopEnd = Number(settings["sound.loopend"] ?? -1);
    const loop = loopStart >= 0 && loopEnd > loopStart ? { start: loopStart, end: loopEnd } : null;
    const playhead = playing ? getPreviewOutput().position() : null;
    drawWave(waveRef.current, previewBuffer, { loop, playhead });
    drawSpectrum(specRef.current, preview.analysis.spectrum, preview.analysis.spectrum_range);
    drawSpectrogram(
      gramRef.current,
      preview.analysis.spectrogram,
      preview.analysis.spectrogram_range,
      preview.analysis.seconds,
    );
  }, [preview, previewBuffer, playing]);

  useEffect(() => {
    if (tab === "design" && isSoundsView) {
      drawScopes();
    }
  }, [tab, isSoundsView, drawScopes]);

  useEffect(() => {
    const waveEl = waveRef.current;
    if (!waveEl || typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(() => drawScopes());
    obs.observe(waveEl);
    return () => obs.disconnect();
  }, [drawScopes]);

  useEffect(() => {
    if (!playing || tab !== "design") return;
    let raf = 0;
    const step = () => {
      drawScopes();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, tab, drawScopes]);

  const canChooseOutput = getPreviewOutput().canChooseOutput;
  const presetGroups = schema ? Object.entries(schema.presets) : [];

  const facts = preview
    ? (() => {
        const { analysis, device } = preview;
        const pitch = analysis.pitch;
        const pitched = Boolean(pitch.frequency && pitch.confidence > 0.7);
        const settings = device.settings;
        const playmode = String(settings["sound.playmode"] ?? "oneshot");
        const rootnote = String(settings["sound.rootnote"] ?? "auto");
        return [
          [messages.sounds.facts.length ?? "length", `${analysis.seconds.toFixed(3)} s`],
          [
            messages.sounds.facts.pitch ?? "pitch",
            pitched
              ? `${pitch.name ?? ""} ${(pitch.cents ?? 0) >= 0 ? "+" : ""}${Math.round(pitch.cents ?? 0)}¢`
              : messages.sounds.unpitched,
          ],
          [messages.sounds.facts.loudness ?? "loudness", `${formatDb(analysis.lufs)} LUFS`],
          [messages.sounds.facts.peak ?? "peak", `${formatDb(analysis.peak_db)} dB`],
          [messages.sounds.facts.bright ?? "bright", `${Math.round(analysis.brightness)} Hz`],
          [messages.sounds.facts.attack ?? "attack", `${Math.round(analysis.attack * 1000)} ms`],
          [messages.sounds.facts.decay ?? "decay", `${analysis.decay.toFixed(2)} s`],
          [messages.sounds.facts.mode ?? "mode", playmode],
          [messages.sounds.facts.size ?? "size", `${(device.bytes / 1024).toFixed(0)} KB`],
          [messages.sounds.facts.upload ?? "upload", `≈ ${Math.max(1, Math.round(device.upload_seconds))} s`],
          [
            messages.sounds.facts.ch ?? "ch",
            analysis.channels === 2 ? messages.sounds.stereo : messages.sounds.mono,
          ],
          [messages.sounds.facts.root ?? "root", rootnote],
        ] as const;
      })()
    : [];

  const similarSummary = preview
    ? preview.similar.length > 0
      ? isZh
        ? `机内最相近：${preview.similar.map((s) => `${s.slot} ${s.name}`).join(" · ")}`
        : `Closest on device: ${preview.similar.map((s) => `${s.slot} ${s.name}`).join(" · ")}`
      : preview.fingerprints?.building
        ? isZh
          ? "正在比对 EP-133 机内音色…"
          : "Comparing with EP-133 sounds…"
        : preview.fingerprints?.ready
          ? ""
          : isZh
            ? "备份真机采样后可比对机内相近音色"
            : "Back up device to compare with its sounds"
    : "";

  const slotNumber = uploadSlot.trim() ? Number(uploadSlot) : null;
  const uploadTargetLabel =
    slotNumber && slotNumber > 0 ? `slot ${slotNumber}` : messages.sounds.nextFreeSlot;

  return (
    <Tabs
      value={tab}
      onValueChange={(next) => {
        if (next) setTab(next as DesignerTab);
      }}
      className="space-y-3 text-xs"
    >
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-te-line-soft pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <SelectField
            aria-label="Start from preset or saved design"
            value=""
            disabled={!schema}
            onValueChange={(value) => {
              if (value) void startFrom(value);
            }}
            className="h-7 rounded-sm border border-line bg-te-white px-2 text-xs text-te-ink"
            items={[
              { value: "", label: messages.sounds.startFrom },
              {
                type: "group",
                label: messages.sounds.startNewGroup,
                items: [{ value: "new:", label: messages.sounds.emptyDesign }],
              },
              ...presetGroups.map(([label, names]) => ({
                type: "group" as const,
                label: `${messages.sounds.presetsPrefix} · ${label}`,
                items: names.map((name) => ({ value: `preset:${name}`, label: name })),
              })),
              ...(library.designs.length > 0
                ? [
                    {
                      type: "group" as const,
                      label: messages.sounds.savedGroup,
                      items: library.designs.map(({ name, slots }) => ({
                        value: `saved:${name}`,
                        label: slots.length > 0 ? `${name} · slot ${slots.join(", ")}` : name,
                      })),
                    },
                  ]
                : []),
            ]}
          />

          <Input
            type="text"
            aria-label={messages.sounds.designNameAria}
            placeholder={messages.sounds.designNamePlaceholder}
            value={design?.name ?? ""}
            onChange={(e) => setDesignName(e.target.value)}
            className="h-7 w-40 rounded-sm border border-line bg-te-white px-2 text-xs font-medium text-te-ink"
          />

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!design}
            onClick={() => void saveDesign(design?.name)}
          >
            {messages.sounds.save}
          </Button>

          {savedName && (
            <Button
              type="button"
              size="sm"
              variant={isConfirming("delete-design") ? "primary" : "ghost"}
              onClick={() => confirmOrRun("delete-design", () => deleteSavedDesign())}
            >
              {isConfirming("delete-design") ? `Delete “${savedName}”?` : messages.sounds.delete}
            </Button>
          )}

          {statusText && (
            <span className="font-mono text-[10px] font-semibold text-te-orange">{statusText}</span>
          )}
        </div>

        <TabsList aria-label="Sound designer mode">
          <TabsTab value="design">{messages.sounds.tabDesign}</TabsTab>
          <TabsTab value="sample">{messages.sounds.tabSample}</TabsTab>
          <TabsTab value="kit">{messages.sounds.tabKit}</TabsTab>
          <TabsIndicator />
        </TabsList>
      </div>

      {/* Design tab */}
      <TabsPanel value="design" className="min-h-0">
        {loading && !schema ? (
          <p className="py-8 text-center font-mono text-xs text-te-muted">
            {messages.sounds.loadingDesigner}
          </p>
        ) : schema && design ? (
          <div className="grid grid-cols-1 gap-4 min-[1080px]:grid-cols-12">
            {/* Parameter controls column */}
            <div className="min-w-0 min-[1080px]:col-span-6 max-h-[520px] overflow-y-auto thin-scroll pr-1">
              <DesignControls
                schema={schema}
                design={design}
                sources={library.sources}
                layerKeys={layerKeys}
                effectKeys={effectKeys}
                lfoKeys={lfoKeys}
                onUpdate={updateDesign}
                onSoloLayer={(idx) => void soloLayer(idx)}
              />
            </div>

            {/* Scopes, transport, analysis, explore & upload column */}
            <div className="min-w-0 min-[1080px]:col-span-6 space-y-2.5">
              {/* Switchable Dark LCD Scope */}
              <div className="space-y-1.5 rounded-sm border border-te-ink bg-te-screen p-2">
                <div className="flex items-center justify-between gap-2 border-b border-te-white/15 pb-1">
                  <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.08em] text-te-screen-text/70">
                    ACOUSTIC SCOPE · 46.875 KHZ
                  </span>
                  <div className="flex items-center gap-1">
                    {(["all", "wave", "spec", "gram"] as const).map((mode) => (
                      <PlainButton
                        key={mode}
                        type="button"
                        onClick={() => setScopeMode(mode)}
                        className={`rounded-xs px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase cursor-pointer ${
                          scopeMode === mode
                            ? "bg-te-orange text-te-white"
                            : "text-te-screen-text/60 hover:text-te-screen-text"
                        }`}
                      >
                        {mode}
                      </PlainButton>
                    ))}
                  </div>
                </div>
                <canvas
                  ref={waveRef}
                  className={
                    scopeMode === "all"
                      ? "block h-24 w-full rounded-xs"
                      : scopeMode === "wave"
                        ? "block h-44 w-full rounded-xs"
                        : "hidden"
                  }
                />
                <div
                  className={
                    scopeMode === "all"
                      ? "grid grid-cols-2 gap-1.5"
                      : scopeMode === "spec" || scopeMode === "gram"
                        ? "grid grid-cols-1"
                        : "hidden"
                  }
                >
                  <canvas
                    ref={specRef}
                    className={
                      scopeMode === "all"
                        ? "block h-20 w-full rounded-xs"
                        : scopeMode === "spec"
                          ? "block h-44 w-full rounded-xs"
                          : "hidden"
                    }
                  />
                  <canvas
                    ref={gramRef}
                    className={
                      scopeMode === "all"
                        ? "block h-20 w-full rounded-xs"
                        : scopeMode === "gram"
                          ? "block h-44 w-full rounded-xs"
                          : "hidden"
                    }
                  />
                </div>
              </div>

              {/* Transport & Output routing */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="dark"
                    disabled={!previewBuffer || rendering}
                    onClick={() => playPreview()}
                  >
                    {messages.sounds.play}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={hold ? "primary" : "outline"}
                    aria-pressed={hold}
                    disabled={!previewBuffer}
                    onClick={() => setHold(!hold)}
                  >
                    {messages.sounds.hold}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" disabled={!playing} onClick={stopPreview}>
                    {messages.sounds.stop}
                  </Button>
                </div>

                <SelectField
                  aria-label="Preview audio output"
                  disabled={!canChooseOutput}
                  value={selectedSinkId}
                  onValueChange={(value) => void selectSink(value)}
                  title={
                    canChooseOutput
                      ? "Route previews through your computer or EP-133 USB output"
                      : "Output device switching is available in Chromium browsers"
                  }
                  className="h-7 max-w-52 rounded-sm border border-line bg-te-white px-1.5 text-xs text-te-ink disabled:opacity-55"
                  items={[
                    { value: "", label: messages.sounds.outputComputer },
                    ...outputs
                      .filter(({ id }) => Boolean(id))
                      .map(({ id, label, isDevice }) => ({
                        value: id,
                        label: isDevice ? `EP-133 · ${label}` : label,
                      })),
                  ]}
                />
              </div>

              {/* Audio & Device Facts */}
              {facts.length > 0 && (
                <div className="space-y-1.5 rounded-sm border border-line bg-te-plate p-2.5">
                  <dl className="grid grid-cols-3 gap-x-3 gap-y-1 sm:grid-cols-4">
                    {facts.map(([label, val]) => (
                      <div
                        key={label}
                        className="flex items-baseline justify-between gap-1 border-b border-te-line-soft pb-0.5"
                      >
                        <dt className="font-mono text-[9px] uppercase text-te-ink-2">{label}</dt>
                        <dd className="font-num text-[11px] font-semibold tabular-nums text-te-ink">{val}</dd>
                      </div>
                    ))}
                  </dl>
                  {preview && preview.device.notes.length > 0 && (
                    <ul className="space-y-0.5 font-mono text-[10px] text-te-ink-2">
                      {preview.device.notes.map((note) => (
                        <li key={note}>• {note}</li>
                      ))}
                    </ul>
                  )}
                  {similarSummary && <p className="font-mono text-[10px] text-te-muted">{similarSummary}</p>}
                </div>
              )}

              {/* Explore: Vary & Morph */}
              <div className="space-y-2 rounded-sm border border-line bg-paper p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={varying}
                      onClick={() => {
                        setVarying(true);
                        void varyDesign().finally(() => setVarying(false));
                      }}
                    >
                      {varying ? messages.sounds.varying : messages.sounds.varyBtn}
                    </Button>
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-te-muted">
                      <span>{messages.sounds.amt}</span>
                      <Slider
                        min={5}
                        max={100}
                        value={Math.round(varyAmount * 100)}
                        aria-label={messages.sounds.amt}
                        onValueChange={(v) => setVaryAmount(v / 100)}
                        className="w-20"
                      />
                      <span className="font-num w-7 tabular-nums text-te-ink">{varyAmount.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[9px] uppercase text-te-muted">
                      {messages.sounds.keep}
                    </span>
                    {LOCK_CHOICES.map(([path, label]) => {
                      const lockId = `sound-lock-${path}`;
                      return (
                        <label
                          key={path}
                          htmlFor={lockId}
                          className="inline-flex items-center gap-1 font-mono text-[10px] text-te-ink-2 cursor-pointer"
                        >
                          <Checkbox
                            id={lockId}
                            checked={varyLocks.includes(path)}
                            onCheckedChange={() => toggleVaryLock(path)}
                          />
                          {messages.sounds.locks[path] ?? label}
                        </label>
                      );
                    })}
                  </div>
                </div>

                {variations.length > 0 && (
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {variations.map((v, idx) => (
                      <div
                        key={variationKey(v.name, v.layers.length, Number(v.layers[0]?.params.pitch ?? idx))}
                        className="flex items-center justify-between rounded-xs border border-te-ink bg-te-white px-1.5 py-1 shadow-te-key"
                      >
                        <PlainButton
                          type="button"
                          onClick={() => void auditionVariation(v)}
                          className="font-mono text-[10px] font-bold text-te-ink hover:text-te-orange cursor-pointer"
                        >
                          ▶ {idx + 1}
                        </PlainButton>
                        <PlainButton
                          type="button"
                          onClick={() => void openDesign(v, { saved: null })}
                          className="font-mono text-[9px] uppercase text-te-ink-2 hover:text-te-ink cursor-pointer"
                        >
                          {messages.sounds.useVariation}
                        </PlainButton>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-te-line-soft pt-2">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-te-ink-2">
                    {messages.sounds.morphTo}
                  </span>
                  <SelectField
                    aria-label="Morph target"
                    value={morphTarget}
                    onValueChange={setMorphTarget}
                    className="h-6 min-w-0 flex-1 rounded-sm border border-line bg-te-white px-1.5 text-[11px]"
                    items={[
                      ...presetGroups.map(([label, names]) => ({
                        type: "group" as const,
                        label,
                        items: names.map((name) => ({ value: `preset:${name}`, label: name })),
                      })),
                      ...(library.designs.length > 0
                        ? [
                            {
                              type: "group" as const,
                              label: messages.sounds.savedGroup,
                              items: library.designs.map(({ name }) => ({
                                value: `saved:${name}`,
                                label: name,
                              })),
                            },
                          ]
                        : []),
                    ]}
                  />
                  <Slider
                    min={0}
                    max={100}
                    value={Math.round(morphT * 100)}
                    aria-label="Morph blend"
                    onValueChange={(v) => setMorphT(v / 100)}
                    className="w-20"
                  />
                  <span className="font-num w-8 font-mono text-[10px] tabular-nums text-te-ink">
                    {morphT.toFixed(2)}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!morphTarget}
                    onClick={() => void morphDesign()}
                  >
                    {messages.sounds.morphBtn}
                  </Button>
                </div>
              </div>

              {/* Upload to device */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-line bg-te-plate p-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] uppercase text-te-ink-2">
                    {messages.sounds.targetSlot}
                  </span>
                  <Input
                    variant="compact"
                    type="number"
                    min={1}
                    max={999}
                    aria-label={messages.sounds.targetSlot}
                    placeholder={messages.sounds.targetSlotAuto}
                    value={uploadSlot}
                    onChange={(e) => setUploadSlot(e.target.value)}
                    className="w-24 rounded-sm border border-line bg-te-white px-1.5 text-center"
                  />
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={uploading}
                  onClick={() =>
                    confirmOrRun("upload-design", async () => {
                      const ok = await uploadDesign(slotNumber);
                      if (ok) setUploadSlot("");
                    })
                  }
                >
                  {uploading
                    ? messages.sounds.uploading
                    : isConfirming("upload-design")
                      ? `Upload “${design.name}” to ${uploadTargetLabel}?`
                      : messages.sounds.uploadDevice}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <p className="py-6 text-center font-mono text-xs text-te-muted">
            {statusText || "Designer unavailable."}
          </p>
        )}
      </TabsPanel>

      {/* Sample tab */}
      <TabsPanel value="sample" className="min-h-0">
        <SampleTab />
      </TabsPanel>

      {/* Kit tab */}
      <TabsPanel value="kit" className="min-h-0">
        <KitTab />
      </TabsPanel>
    </Tabs>
  );
}
