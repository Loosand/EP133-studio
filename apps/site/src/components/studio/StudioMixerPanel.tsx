"use client";

import { PlayIcon, SlidersHorizontalIcon } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { Slider } from "@ep133/ui/slider";
import { Toggle } from "@ep133/ui/toggle";
import { getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";
import { demoBus, type DemoTrack, velocityFromSymbol } from "@/lib/demo-studio";

export function trackRoleColor(role: string): string {
  switch (role) {
    case "chipLead":
    case "laser":
      return "#8b5cf6";
    case "chipHarmony":
    case "arp":
      return "#3b82f6";
    case "keys":
      return "#22a06b";
    case "bass":
    case "chipBass":
      return "#e04f3e";
    default:
      return "#f15a22";
  }
}

export interface StudioMixerPanelProps {
  locale: Locale;
  tracks: readonly DemoTrack[];
  bpm: number;
  onUpdateTrackGain: (trackIdx: number, gain: number) => void;
  onToggleMute: (trackIdx: number) => void;
  onToggleSolo: (trackIdx: number) => void;
}

export const StudioMixerPanel = memo(function StudioMixerPanel({
  locale,
  tracks,
  bpm,
  onUpdateTrackGain,
  onToggleMute,
  onToggleSolo,
}: StudioMixerPanelProps) {
  const [masterVol, setMasterVol] = useState(82);
  const [masterCutoff, setMasterCutoff] = useState(16000);
  const [masterFx, setMasterFx] = useState(false);

  const peaksRef = useRef<Record<string, number>>({});
  const meterBarRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const tick = () => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      const decay = dt * 2.8;
      let anyActive = false;

      for (const tr of tracks) {
        const key = `${tr.pad}::${tr.name}`;
        const cur = Math.max(peaksRef.current[key] ?? 0, peaksRef.current[tr.pad] ?? 0);
        const next = Math.max(0, cur - decay);
        peaksRef.current[key] = next;
        peaksRef.current[tr.pad] = next;
        const bar = meterBarRefs.current[tr.id];
        if (bar) {
          bar.style.height = `${Math.round(next * 100)}%`;
        }
        if (next > 0.005) anyActive = true;
      }

      if (anyActive) {
        raf = window.requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };

    const offNote = demoBus.onNote((ev) => {
      if (!ev.on) return;
      const lvl = Math.min(1, ev.velocity / 127);
      const key = `${ev.pad}::${ev.label ?? ev.role}`;
      peaksRef.current[key] = Math.max(peaksRef.current[key] ?? 0, lvl);
      peaksRef.current[ev.pad] = Math.max(peaksRef.current[ev.pad] ?? 0, lvl);
      if (!raf) {
        last = performance.now();
        raf = window.requestAnimationFrame(tick);
      }
    });

    return () => {
      offNote();
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [tracks]);

  const anySolo = tracks.some((t) => t.solo);

  return (
    <div className="flex h-full items-stretch justify-between gap-3 overflow-x-auto thin-scroll bg-[#f7f6f1] px-4 py-2.5">
      {/* Left: Channel Strips */}
      <div className="flex items-stretch gap-2">
        {tracks.map((tr, idx) => {
          const gainPct = Math.round((tr.gain ?? 1) * 100);
          const color = trackRoleColor(tr.role);
          const dimmed = tr.muted || (anySolo && !tr.solo);

          return (
            <div
              key={tr.id}
              className={`flex w-[86px] shrink-0 flex-col justify-between rounded-[6px] border border-te-ink/12 bg-white px-2 py-2 transition-opacity ${
                dimmed ? "opacity-55" : ""
              }`}
            >
              {/* Strip Header */}
              <div className="space-y-1.5">
                <div className="h-1 w-full rounded-full" style={{ backgroundColor: color }} />
                <button
                  type="button"
                  onClick={() => {
                    const firstIdx = tr.symbols.findIndex((s) => velocityFromSymbol(s) > 0);
                    const n = (firstIdx >= 0 ? tr.notes?.[firstIdx] : undefined) ?? tr.note ?? 36;
                    const chord = (firstIdx >= 0 ? tr.chords?.[firstIdx] : undefined) ?? undefined;
                    const durSteps = (firstIdx >= 0 ? tr.durations?.[firstIdx] : undefined) ?? undefined;
                    const stepSec = 60 / Math.max(40, bpm) / 4;
                    getDemoSynth().trigger(
                      tr.role,
                      Math.max(1, Math.min(127, Math.round(112 * (tr.gain ?? 1)))),
                      n,
                      tr.pad,
                      durSteps ? durSteps * stepSec : undefined,
                      chord,
                    );
                    demoBus.emitNote({
                      pad: tr.pad,
                      role: tr.role,
                      note: n,
                      velocity: Math.round(112 * (tr.gain ?? 1)),
                      on: true,
                      kind: "play",
                      label: tr.name,
                    });
                  }}
                  className="flex w-full items-center gap-1 truncate text-left font-mono text-[10.5px] font-bold text-te-ink hover:text-te-orange cursor-pointer"
                  title={locale === "zh-CN" ? "试听声部" : "Audition"}
                >
                  <PlayIcon className="size-2.5 shrink-0 text-te-orange" />
                  <span className="truncate">{tr.name}</span>
                </button>
              </div>

              {/* Native Vertical @ui-sdk Slider Fader + Peak Meter */}
              <div className="my-1.5 flex flex-1 items-center justify-center gap-2 min-h-[96px]">
                <Slider
                  orientation="vertical"
                  accent="ink"
                  min={0}
                  max={120}
                  value={gainPct}
                  aria-label={`${tr.name} gain`}
                  onValueChange={(v) => onUpdateTrackGain(idx, v / 100)}
                  className="h-24"
                />

                <div className="relative h-24 w-2 overflow-hidden rounded-full border border-te-ink/10 bg-paper-2">
                  <div
                    ref={(el) => {
                      meterBarRefs.current[tr.id] = el;
                    }}
                    className="absolute bottom-0 left-0 right-0 rounded-full transition-[height] duration-75"
                    style={{
                      height: "0%",
                      background: "linear-gradient(to top, #3fa96b 0%, #efb02e 72%, #f15a22 100%)",
                    }}
                  />
                </div>
              </div>

              {/* Bottom Controls: M / S + Gain Readout */}
              <div className="space-y-1 border-t border-te-ink/8 pt-1.5">
                <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] font-bold">
                  <Toggle
                    pressed={Boolean(tr.muted)}
                    onPressedChange={() => onToggleMute(idx)}
                    variant="dark"
                    size="2xs"
                    className="flex-1 rounded-[3px]"
                  >
                    M
                  </Toggle>
                  <Toggle
                    pressed={Boolean(tr.solo)}
                    onPressedChange={() => onToggleSolo(idx)}
                    variant="accent"
                    size="2xs"
                    className="flex-1 rounded-[3px]"
                  >
                    S
                  </Toggle>
                </div>
                <div className="text-center font-num text-[10px] font-bold text-te-ink-2">
                  {gainPct}%
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Right: Master Out Bus */}
      <div className="flex w-[196px] shrink-0 flex-col justify-between rounded-[6px] border border-te-ink/15 bg-white p-3">
        <div className="flex items-center gap-1.5 border-b border-te-ink/10 pb-1.5 font-mono text-[10.5px] font-bold uppercase text-te-ink">
          <SlidersHorizontalIcon className="size-3.5 text-te-orange" />
          <span>{locale === "zh-CN" ? "MASTER 总输出" : "MASTER OUT"}</span>
        </div>

        <div className="space-y-2.5 py-1 text-xs">
          <div className="space-y-0.5">
            <div className="flex justify-between font-mono text-[10px] font-semibold">
              <span className="text-te-muted">VOLUME</span>
              <span className="font-num font-bold text-te-ink">{masterVol}%</span>
            </div>
            <Slider
              min={0}
              max={100}
              value={masterVol}
              aria-label="Master Volume"
              onValueChange={(v) => {
                setMasterVol(v);
                getDemoSynth().setMasterVolume(v);
              }}
            />
          </div>

          <div className="space-y-0.5">
            <div className="flex justify-between font-mono text-[10px] font-semibold">
              <span className="text-te-muted">LPF CUTOFF</span>
              <span className="font-num font-bold text-te-ink">
                {masterCutoff >= 1000 ? `${(masterCutoff / 1000).toFixed(1)} kHz` : `${masterCutoff} Hz`}
              </span>
            </div>
            <Slider
              min={300}
              max={16000}
              step={100}
              value={masterCutoff}
              aria-label="Master LPF Cutoff"
              onValueChange={(v) => {
                setMasterCutoff(v);
                getDemoSynth().setFilterCutoff(v);
              }}
            />
          </div>
        </div>

        <Toggle
          pressed={masterFx}
          onPressedChange={(next) => {
            setMasterFx(next);
            getDemoSynth().setFxSend(next);
          }}
          variant="accent"
          size="xs"
          className="w-full py-1"
        >
          {masterFx ? "SPACE DELAY · ON" : "SPACE DELAY · OFF"}
        </Toggle>
      </div>
    </div>
  );
});
