import { useEffect, useState } from "react";
import type { KitPadRow, PadSetParams, PadSettings, PlayMode } from "@/api/types";
import { Button } from "@/components/ui/button";
import { TermTip } from "@/components/ui/term-tip";
import { PAD_ROWS } from "@/domain/device";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { GROUPS, PROJECT_COUNT, usePadsStore } from "@/stores/pads-store";
import { useStudioStore } from "@/stores/studio-store";

const EMPTY_KIT_PADS: KitPadRow[] = [];
const MODE_BADGE: Record<string, string> = { key: "K", legato: "L" };

interface DraftPadValues {
  sound: string;
  channel: string;
  mode: PlayMode;
  level: number;
  pan: number;
  attack: string;
  release: string;
}

function toDraft(pad: PadSettings | undefined): DraftPadValues {
  return {
    sound: pad?.sound ? String(pad.sound) : "",
    channel: pad?.channel ? String(pad.channel) : "none",
    mode: pad?.mode ?? "oneshot",
    level: pad?.level ?? 100,
    pan: pad?.pan ?? 0,
    attack: pad?.attack !== null && pad?.attack !== undefined ? String(pad.attack) : "0",
    release: pad?.release !== null && pad?.release !== undefined ? String(pad.release) : "0",
  };
}

export function PadMapPanel() {
  const { messages } = useI18n();
  const isSoundsView = useStudioStore((s) => s.view === "sounds");
  const kitPads = useStudioStore((s) => s.server?.kit.pads) ?? EMPTY_KIT_PADS;
  const auditionPad = useEditorStore((s) => s.auditionPad);

  const project = usePadsStore((s) => s.project);
  const group = usePadsStore((s) => s.group);
  const pads = usePadsStore((s) => s.pads);
  const selectedPad = usePadsStore((s) => s.selectedPad);
  const loading = usePadsStore((s) => s.loading);
  const saving = usePadsStore((s) => s.saving);
  const loaded = usePadsStore((s) => s.loaded);
  const status = usePadsStore((s) => s.status);
  const statusError = usePadsStore((s) => s.statusError);
  const setGroup = usePadsStore((s) => s.setGroup);
  const selectPad = usePadsStore((s) => s.selectPad);
  const loadMap = usePadsStore((s) => s.loadMap);
  const openProject = usePadsStore((s) => s.openProject);
  const readPad = usePadsStore((s) => s.readPad);
  const applyPad = usePadsStore((s) => s.applyPad);
  const undoPad = usePadsStore((s) => s.undoPad);
  const subscribeEvents = usePadsStore((s) => s.subscribeEvents);

  useEffect(() => {
    return subscribeEvents();
  }, [subscribeEvents]);

  useEffect(() => {
    if (isSoundsView && !loaded && !loading) {
      void loadMap();
    }
  }, [isSoundsView, loaded, loading, loadMap]);

  const currentPad = pads[selectedPad];
  const [draft, setDraft] = useState<DraftPadValues>(() => toDraft(currentPad));

  useEffect(() => {
    setDraft(toDraft(currentPad));
  }, [currentPad]);

  const fallbackNameForPad = (label: string): string | null => {
    const match = kitPads.find((row) => row.pad === label);
    return match?.project_1_sound ?? match?.aliases[0] ?? null;
  };

  const handleApply = () => {
    const changes: PadSetParams = {};
    const wantedSound = draft.sound.trim() ? Number(draft.sound) : null;
    if (wantedSound !== null && Number.isFinite(wantedSound) && wantedSound !== (currentPad?.sound ?? null)) {
      changes.sound = wantedSound;
    }
    const wantedChannel = draft.channel === "none" ? null : Number(draft.channel);
    if (wantedChannel !== (currentPad?.channel ?? null)) {
      changes.channel = wantedChannel ?? "none";
    }
    if (wantedSound || currentPad?.sound) {
      if (draft.mode !== (currentPad?.mode ?? "oneshot")) {
        changes.mode = draft.mode;
      }
      if (draft.level !== (currentPad?.level ?? 100)) {
        changes.level = draft.level;
      }
      if (draft.pan !== (currentPad?.pan ?? 0)) {
        changes.pan = draft.pan;
      }
      const wantedAtk = Number(draft.attack);
      if (Number.isFinite(wantedAtk) && wantedAtk !== (currentPad?.attack ?? 0)) {
        changes.attack = wantedAtk;
      }
      const wantedRel = Number(draft.release);
      if (Number.isFinite(wantedRel) && wantedRel !== (currentPad?.release ?? 0)) {
        changes.release = wantedRel;
      }
    }
    void applyPad(selectedPad, changes);
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Project strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-te-muted">
            {messages.sounds.project}
            <TermTip id="projectSlots" />
          </span>
          <fieldset className="m-0 flex flex-wrap gap-1 border-0 p-0" aria-label="Device project">
            {Array.from({ length: PROJECT_COUNT }, (_, n) => n + 1).map((projNum) => {
              const active = project === projNum;
              return (
                <button
                  key={`proj-${projNum}`}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    void openProject(projNum);
                  }}
                  title={projNum >= 6 ? `Project ${projNum} (starts empty)` : `Project ${projNum}`}
                  className={`font-num h-6 min-w-5 rounded-[2px] border-[1.5px] px-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? "border-te-ink bg-te-orange text-te-ink"
                      : "border-te-ink/35 bg-paper text-te-ink hover:border-te-ink hover:bg-white"
                  }`}
                >
                  {projNum}
                </button>
              );
            })}
          </fieldset>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={() => {
            void loadMap();
          }}
        >
          {loading ? messages.sounds.reading : messages.sounds.readAll}
        </Button>
      </div>

      {/* Group switcher A-D */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-[3px] border-[1.5px] border-te-ink bg-paper-2 p-0.5">
          {GROUPS.map((g) => {
            const active = group === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={`rounded-[2px] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                  active ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
                }`}
              >
                {messages.sounds.groupPrefix} {g}
              </button>
            );
          })}
        </div>
        <span className="font-mono text-[10px] text-te-muted">{messages.sounds.bankMap}</span>
      </div>

      {/* 4x3 EP-133 pad matrix */}
      <section className="grid grid-cols-3 gap-1.5" aria-label={`Group ${group} pads`}>
        {PAD_ROWS.flatMap((row) =>
          row.map((key) => {
            const label = `${group}${key}`;
            const pad = pads[label];
            const selected = label === selectedPad;
            const soundNum = pad?.sound ?? null;
            const displayName =
              soundNum !== null && soundNum > 0
                ? pad?.name || fallbackNameForPad(label) || `#${soundNum}`
                : "empty";
            const modeMark = pad?.mode ? (MODE_BADGE[pad.mode] ?? "") : "";
            const chTag = pad?.channel ? `ch${pad.channel}` : "";
            return (
              <button
                key={label}
                type="button"
                data-pad={label}
                aria-pressed={selected}
                onClick={() => selectPad(label, { read: true })}
                title={
                  soundNum
                    ? `${label}: ${displayName} (slot ${soundNum})${chTag ? `, ${chTag}` : ""}, ${pad?.mode ?? "oneshot"}`
                    : `${label}: empty`
                }
                className={`pad-map-cell flex min-h-[52px] min-w-0 flex-col justify-between rounded-[3px] border-[1.5px] p-1.5 text-left transition-all cursor-pointer ${
                  selected
                    ? "border-te-orange bg-te-ink text-paper shadow-[0_0_0_1px_var(--color-te-orange)]"
                    : soundNum
                      ? "border-te-ink bg-paper text-te-ink hover:bg-white"
                      : "border-te-ink/30 bg-paper-2/70 text-te-muted hover:border-te-ink/60"
                }`}
              >
                <div className="flex w-full min-w-0 items-center justify-between gap-1">
                  <span className="font-num shrink-0 text-[11px] font-bold">
                    {key === "Enter" ? "ENT" : key}
                  </span>
                  <span className="truncate font-mono text-[9px] uppercase opacity-75">
                    {[chTag, modeMark].filter(Boolean).join(" ")}
                  </span>
                </div>
                <div className="flex w-full min-w-0 items-baseline justify-between gap-1">
                  <span className="min-w-0 flex-1 truncate text-[10px] font-medium">{displayName}</span>
                  {soundNum ? (
                    <span className="font-num shrink-0 text-[9px] opacity-70">{soundNum}</span>
                  ) : null}
                </div>
              </button>
            );
          }),
        )}
      </section>

      {/* Selected pad inspector */}
      <div className="rounded-[3px] border-[1.5px] border-te-ink/30 bg-paper-2/70 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-[2px] bg-te-ink px-1.5 py-0.5 font-num text-[11px] font-bold text-paper">
              {selectedPad}
            </span>
            <span className="font-mono text-[11px] font-semibold text-te-ink truncate">
              {currentPad?.name ||
                (currentPad?.sound ? `slot ${currentPad.sound}` : messages.sounds.emptyPad)}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={saving}
              onClick={() => {
                void auditionPad(selectedPad);
              }}
            >
              {messages.sounds.hit}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={saving}
              onClick={() => {
                void readPad(selectedPad);
              }}
            >
              {messages.sounds.read}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-0.5">
            <span className="font-mono text-[10px] uppercase text-te-muted">{messages.sounds.soundSlot}</span>
            <input
              type="number"
              min={0}
              max={999}
              placeholder={messages.sounds.empty}
              value={draft.sound}
              onChange={(e) => setDraft((d) => ({ ...d, sound: e.target.value }))}
              className="font-num h-7 rounded-[2px] border-[1.5px] border-te-ink/40 bg-paper px-2 text-xs text-te-ink"
            />
          </label>

          <label className="flex flex-col gap-0.5">
            <span className="font-mono text-[10px] uppercase text-te-muted">
              {messages.sounds.midiChannel}
            </span>
            <select
              value={draft.channel}
              onChange={(e) => setDraft((d) => ({ ...d, channel: e.target.value }))}
              className="h-7 rounded-[2px] border-[1.5px] border-te-ink/40 bg-paper px-1.5 text-xs text-te-ink"
            >
              <option value="none">{messages.sounds.channelNone}</option>
              {Array.from({ length: 16 }, (_, i) => i + 1).map((ch) => (
                <option key={`ch-${ch}`} value={String(ch)}>
                  ch {ch}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-te-muted">
              {messages.sounds.playMode}
              <TermTip id="playMode" />
            </span>
            <select
              aria-label={messages.sounds.playMode}
              value={draft.mode}
              onChange={(e) => setDraft((d) => ({ ...d, mode: e.target.value as PlayMode }))}
              className="h-7 rounded-[2px] border-[1.5px] border-te-ink/40 bg-paper px-1.5 text-xs text-te-ink"
            >
              <option value="oneshot">oneshot</option>
              <option value="key">key</option>
              <option value="legato">legato</option>
            </select>
          </div>

          <label className="flex flex-col gap-0.5">
            <span className="flex items-center justify-between font-mono text-[10px] uppercase text-te-muted">
              <span>{messages.sounds.level}</span>
              <span className="font-num text-te-ink">{draft.level}</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={draft.level}
              onChange={(e) => setDraft((d) => ({ ...d, level: Number(e.target.value) }))}
              className="te-range h-7 w-full"
            />
          </label>

          <label className="flex flex-col gap-0.5">
            <span className="flex items-center justify-between font-mono text-[10px] uppercase text-te-muted">
              <span>{messages.sounds.pan}</span>
              <span className="font-num text-te-ink">{draft.pan}</span>
            </span>
            <input
              type="range"
              min={-100}
              max={100}
              value={draft.pan}
              onChange={(e) => setDraft((d) => ({ ...d, pan: Number(e.target.value) }))}
              className="te-range h-7 w-full"
            />
          </label>

          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex flex-col gap-0.5">
              <span className="font-mono text-[10px] uppercase text-te-muted">{messages.sounds.atk}</span>
              <input
                type="number"
                min={0}
                max={255}
                value={draft.attack}
                onChange={(e) => setDraft((d) => ({ ...d, attack: e.target.value }))}
                className="font-num h-7 rounded-[2px] border-[1.5px] border-te-ink/40 bg-paper px-1.5 text-xs text-te-ink"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="font-mono text-[10px] uppercase text-te-muted">{messages.sounds.rel}</span>
              <input
                type="number"
                min={0}
                max={255}
                value={draft.release}
                onChange={(e) => setDraft((d) => ({ ...d, release: e.target.value }))}
                className="font-num h-7 rounded-[2px] border-[1.5px] border-te-ink/40 bg-paper px-1.5 text-xs text-te-ink"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <p
            className={`min-w-0 flex-1 truncate font-mono text-[10px] ${
              statusError ? "text-te-red" : "text-te-ink-2"
            }`}
            title={status}
          >
            {status || messages.sounds.selectPadHint}
          </p>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={saving}
              onClick={() => {
                void undoPad();
              }}
            >
              {messages.sounds.undo}
            </Button>
            <Button type="button" size="sm" variant="primary" disabled={saving} onClick={handleApply}>
              {saving ? messages.sounds.writing : messages.sounds.apply}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
