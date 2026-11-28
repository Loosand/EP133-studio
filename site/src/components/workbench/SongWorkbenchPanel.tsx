"use client";

import { PlayIcon, SquareIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";

interface LaneDef {
  id: string;
  label: string;
  color: string;
  role: string;
  note: number;
}

const LANES: readonly LaneDef[] = [
  { id: "drums_main", label: "drums_main", color: "#f15a22", role: "kick", note: 36 },
  { id: "hat_groove", label: "hat_groove", color: "#5394b5", role: "openhat", note: 44 },
  { id: "bass_808", label: "bass_808", color: "#bc487d", role: "bass", note: 36 },
  { id: "rhodes_chords", label: "rhodes_chords", color: "#3fa96b", role: "keys", note: 60 },
];

interface SectionCol {
  id: string;
  name: string;
  repeat: number;
  active: Record<string, boolean>;
}

const INITIAL_SECTIONS: SectionCol[] = [
  { id: "s1", name: "Intro", repeat: 1, active: { drums_main: false, hat_groove: true, bass_808: false, rhodes_chords: true } },
  { id: "s2", name: "Groove A", repeat: 2, active: { drums_main: true, hat_groove: true, bass_808: true, rhodes_chords: false } },
  { id: "s3", name: "Hook / Drop", repeat: 2, active: { drums_main: true, hat_groove: true, bass_808: true, rhodes_chords: true } },
  { id: "s4", name: "Break", repeat: 1, active: { drums_main: false, hat_groove: false, bass_808: true, rhodes_chords: true } },
  { id: "s5", name: "Outro", repeat: 1, active: { drums_main: true, hat_groove: false, bass_808: false, rhodes_chords: true } },
];

export function SongWorkbenchPanel({ locale, bpm, isGuide }: { locale: Locale; bpm: number; isGuide: boolean }) {
  const [sections, setSections] = useState<SectionCol[]>(INITIAL_SECTIONS);
  const [previewing, setPreviewing] = useState(false);
  const [activeCol, setActiveCol] = useState<number | null>(null);

  const toggleCell = (secIdx: number, laneId: string) => {
    setSections((prev) =>
      prev.map((sec, idx) =>
        idx !== secIdx ? sec : { ...sec, active: { ...sec.active, [laneId]: !sec.active[laneId] } },
      ),
    );
  };

  const cycleRepeat = (secIdx: number) => {
    const order = [1, 2, 4];
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== secIdx) return sec;
        const next = order[(order.indexOf(sec.repeat) + 1) % order.length] ?? 1;
        return { ...sec, repeat: next };
      }),
    );
  };

  useEffect(() => {
    if (!previewing) {
      setActiveCol(null);
      return;
    }
    let idx = 0;
    const playSec = (colIdx: number) => {
      setActiveCol(colIdx);
      const sec = sections[colIdx];
      if (!sec) return;
      const synth = getDemoSynth();
      for (const lane of LANES) {
        if (sec.active[lane.id]) {
          synth.trigger(lane.role, 108, lane.note);
        }
      }
    };
    playSec(0);
    const id = window.setInterval(() => {
      idx = (idx + 1) % sections.length;
      playSec(idx);
    }, 950);
    return () => window.clearInterval(id);
  }, [previewing, sections]);

  const totalBars = useMemo(() => sections.reduce((sum, s) => sum + s.repeat, 0), [sections]);
  const totalSec = Math.round((totalBars * 4 * 60) / Math.max(40, bpm));

  const expression = useMemo(() => {
    return sections
      .map((s) => {
        const layers = LANES.filter((l) => s.active[l.id]).map((l) => l.label);
        const body = layers.length === 0 ? "rest" : layers.length === 1 ? layers[0] : `(${layers.join(" + ")})`;
        return s.repeat > 1 ? `${body} * ${s.repeat}` : body;
      })
      .join(" -> ");
  }, [sections]);

  return (
    <div className="space-y-3">
      {isGuide ? (
        <div className="rounded-[3px] border-[1.5px] border-te-ink bg-te-orange-soft/75 px-3 py-1.5 text-xs text-te-ink">
          {locale === "zh-CN"
            ? "Song 编曲台：竖列代表时间段落（可点 ×1/×2/×4 改重复次数），横向声部点亮即叠奏。下方会自动生成标准 MCP 编曲表达式。"
            : "Song Arranger: Columns are timeline sections (click ×1/×2/×4 repeats); illuminated cells layer patterns vertically in sync."}
        </div>
      ) : null}

      <div className="rounded-[4px] border-[1.5px] border-te-ink bg-paper p-3 shadow-te-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-3 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-te-ink">demo_arrangement</span>
            <span className="rounded-[2px] bg-paper-2 px-1.5 py-0.5 font-num text-[10px] font-bold text-te-ink-2">
              {totalBars} BARS · 0:{String(totalSec).padStart(2, "0")} @ {Math.round(bpm)} BPM
            </span>
          </div>

          <button
            type="button"
            onClick={() => setPreviewing((p) => !p)}
            className={`te-key inline-flex items-center gap-1.5 px-3 py-1 font-mono text-xs font-bold cursor-pointer ${
              previewing ? "bg-te-ink text-paper" : "bg-te-orange text-te-ink"
            }`}
          >
            {previewing ? <SquareIcon className="size-3 fill-current" /> : <PlayIcon className="size-3 fill-current" />}
            {previewing
              ? locale === "zh-CN"
                ? "停止段落预览"
                : "Stop Song"
              : locale === "zh-CN"
                ? "试听 Song 编曲"
                : "Preview Song"}
          </button>
        </div>

        {/* Multi-lane column grid */}
        <div className="mt-3 overflow-x-auto thin-scroll pb-1">
          <div className="min-w-[540px] space-y-2">
            {/* Header row */}
            <div className="grid grid-cols-[140px_repeat(5,minmax(0,1fr))] gap-2 items-center">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-te-muted">
                {locale === "zh-CN" ? "声部 LANE" : "LANES"}
              </span>
              {sections.map((sec, sIdx) => (
                <div
                  key={sec.id}
                  className={`flex items-center justify-between rounded-[3px] border px-2 py-1 font-mono text-[10.5px] font-bold transition-colors ${
                    activeCol === sIdx
                      ? "border-te-orange bg-te-orange text-te-ink"
                      : "border-te-ink/40 bg-paper-2 text-te-ink"
                  }`}
                >
                  <span className="truncate">{sec.name}</span>
                  <button
                    type="button"
                    onClick={() => cycleRepeat(sIdx)}
                    className="rounded-[2px] border border-te-ink/50 bg-paper px-1 font-num text-[9.5px] hover:bg-white cursor-pointer"
                  >
                    ×{sec.repeat}
                  </button>
                </div>
              ))}
            </div>

            {/* Lane rows */}
            {LANES.map((lane) => (
              <div key={lane.id} className="grid grid-cols-[140px_repeat(5,minmax(0,1fr))] gap-2 items-center">
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-te-ink">
                  <span className="inline-block size-2.5 rounded-[2px]" style={{ background: lane.color }} />
                  <span className="truncate">{lane.label}</span>
                </div>
                {sections.map((sec, sIdx) => {
                  const on = Boolean(sec.active[lane.id]);
                  return (
                    <button
                      key={`${lane.id}-${sec.id}`}
                      type="button"
                      onClick={() => toggleCell(sIdx, lane.id)}
                      aria-pressed={on}
                      className={`h-9 rounded-[3px] border transition-all cursor-pointer flex items-center justify-center font-mono text-[10px] font-bold ${
                        on
                          ? "border-te-ink text-paper shadow-te-key"
                          : "border-paper-3 bg-paper-2/60 text-te-muted hover:border-te-ink/50"
                      }`}
                      style={on ? { backgroundColor: lane.color } : undefined}
                    >
                      {on ? `×${sec.repeat}` : "·"}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Synchronized Song Notation Output */}
        <div className="mt-3 rounded-[3px] border border-te-ink bg-[#151516] px-3 py-2 font-mono text-[11px] text-paper">
          <div className="text-[9px] font-bold uppercase tracking-[0.08em] text-te-orange">
            {locale === "zh-CN" ? "实时 MCP save_song 编曲表达式" : "LIVE MCP save_song EXPRESSION"}
          </div>
          <div className="mt-1 break-all leading-relaxed text-white/90">{expression}</div>
        </div>
      </div>
    </div>
  );
}
