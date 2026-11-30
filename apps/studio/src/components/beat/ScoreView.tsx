import { useEffect, useRef } from "react";
import type { CheckPatternResult, Score, ScoreItem, ScoreStaff } from "@/api/types";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { computeActiveStep } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

const SVG_NS = "http://www.w3.org/2000/svg";
const HALF = 5;
const STAFF_HEIGHT = 8 * HALF;
const WIDTH = 920;
const LEFT = 70;
const RIGHT = 14;
const STEM = 30;
const STAFF_GAP = 110;
const SYSTEM_PADDING = 64;
const BEAMS: Record<string, number> = {
  whole: 0,
  half: 0,
  quarter: 0,
  eighth: 1,
  "16th": 2,
  "32nd": 3,
  "64th": 4,
};
const HOLLOW = new Set(["whole", "half"]);
const CLEF_GLYPHS: Record<string, { glyph: string; size: number; dy: number }> = {
  bass: { glyph: "𝄢", size: 34, dy: -8 },
  treble: { glyph: "𝄞", size: 48, dy: -10 },
};
const OCTAVE_MARKS = ["", "8vb", "15mb", "22mb"];

const SCORE_STYLE_MAP: Record<string, string> = {
  score: "width:100%;min-width:620px;display:block;",
  "staff-line": "stroke:var(--color-te-ink);stroke-width:1;",
  ledger: "stroke:var(--color-te-ink);stroke-width:1;",
  "bar-line": "stroke:var(--color-te-ink);stroke-width:1.2;",
  "bar-line final": "stroke:var(--color-te-ink);stroke-width:3.5;",
  clef: "fill:var(--color-te-ink);",
  "clef-glyph": 'fill:var(--color-te-ink);font-family:"Apple Symbols","Noto Music","Segoe UI Symbol",serif;',
  "time-sig": "font:700 19px var(--font-num);fill:var(--color-te-ink);",
  "bar-number": "font:10px var(--font-num);fill:var(--color-te-muted);",
  "octave-mark": "font:10px var(--font-num);fill:var(--color-te-muted);",
  head: "fill:var(--color-te-ink);",
  "head hollow": "fill:#ffffff;stroke:var(--color-te-ink);stroke-width:1.5;",
  "head-x": "stroke:var(--color-te-ink);stroke-width:1.8;fill:none;",
  stem: "stroke:var(--color-te-ink);stroke-width:1.3;",
  beam: "fill:var(--color-te-ink);",
  flag: "stroke:var(--color-te-ink);stroke-width:1.8;fill:none;",
  dot: "fill:var(--color-te-ink);",
  accent: "font:700 14px var(--font-sans);fill:var(--color-te-orange);",
  "ghost-mark": "font:13px var(--font-sans);fill:var(--color-te-ink-2);",
  accidental: 'font:15px "Apple Symbols","Noto Music",serif;fill:var(--color-te-ink);',
  "open-mark": "fill:none;stroke:var(--color-te-ink);stroke-width:1.3;",
  tuplet: "font:11px var(--font-num);fill:var(--color-te-ink-2);",
  "score-playhead": "stroke:var(--color-te-orange);stroke-width:2.5;",
  "rest-block": "fill:var(--color-te-ink);",
  tie: "fill:none;stroke:var(--color-te-ink);stroke-width:1.3;",
  "staff-name":
    "font:10px var(--font-num);letter-spacing:0.06em;fill:var(--color-te-muted);text-transform:uppercase;",
  "rest-stroke":
    "fill:none;stroke:var(--color-te-ink);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;",
  "rest-dot": "fill:var(--color-te-ink);",
};

function svgEl(tag: string, attrs: Record<string, string | number> = {}, text?: string): SVGElement {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  const cls = typeof attrs.class === "string" ? attrs.class : "";
  const mapped = SCORE_STYLE_MAP[cls];
  if (mapped) node.setAttribute("style", mapped);
  if (text !== undefined) node.textContent = text;
  return node;
}

interface PlacedNote {
  item: ScoreItem;
  x: number;
  up: boolean;
  low: number;
  high: number;
  beams: number;
  beat: number;
}

interface PlayheadLine {
  line: SVGElement;
  from: number;
  to: number;
}

function buildScoreDom(
  score: Score,
  container: HTMLElement,
): { playheads: PlayheadLine[]; xOf: (beat: number) => number } {
  const playheads: PlayheadLine[] = [];
  const firstStaff = score.staves[0];
  if (!firstStaff) {
    return { playheads, xOf: () => LEFT };
  }

  const bars = firstStaff.bars.length;
  const barsPerSystem = score.steps_per_beat > 4 ? 1 : 2;
  const systems = Math.ceil(bars / barsPerSystem);
  const barWidth = (WIDTH - LEFT - RIGHT) / barsPerSystem;
  const systemHeight = SYSTEM_PADDING + (score.staves.length - 1) * STAFF_GAP + STAFF_HEIGHT + 40;

  const root = svgEl("svg", {
    viewBox: `0 0 ${WIDTH} ${systems * systemHeight + 10}`,
    class: "score",
    role: "img",
    "aria-label": "Pattern as sheet music",
  });

  const xOf = (beat: number) => {
    const bar = Math.floor(beat / 4 + 1e-9);
    const within = beat - bar * 4;
    return LEFT + (bar % barsPerSystem) * barWidth + 16 + (within / 4) * (barWidth - 30);
  };

  for (let system = 0; system < systems; system++) {
    const firstBar = system * barsPerSystem;
    const lastBar = Math.min(bars, firstBar + barsPerSystem) - 1;
    const group = svgEl("g");
    root.append(group);

    score.staves.forEach((staff, index) => {
      const top = system * systemHeight + SYSTEM_PADDING + index * STAFF_GAP;
      drawStaff(group, staff, top, firstBar, lastBar, bars, barWidth, system === 0, index === 0);
      const items = staff.bars.slice(firstBar, lastBar + 1).flat();
      drawItems(group, staff, items, top, (lastBar + 1) * 4, xOf);
    });

    const top = system * systemHeight + SYSTEM_PADDING;
    const bottom = top + (score.staves.length - 1) * STAFF_GAP + STAFF_HEIGHT;
    const line = svgEl("line", {
      class: "score-playhead",
      x1: 0,
      x2: 0,
      y1: top - 34,
      y2: bottom + 14,
      visibility: "hidden",
    });
    group.append(line);
    playheads.push({ line, from: firstBar * 4, to: (lastBar + 1) * 4 });
  }

  container.append(root);
  return { playheads, xOf };
}

function drawStaff(
  group: SVGElement,
  staff: ScoreStaff,
  top: number,
  firstBar: number,
  lastBar: number,
  bars: number,
  barWidth: number,
  firstSystem: boolean,
  topStaff: boolean,
) {
  const right = WIDTH - RIGHT;
  for (let line = 0; line < 5; line++) {
    const y = top + line * 2 * HALF;
    group.append(svgEl("line", { class: "staff-line", x1: 8, x2: right, y1: y, y2: y }));
  }
  if (staff.clef === "percussion") {
    for (const x of [18, 25]) {
      group.append(svgEl("rect", { class: "clef", x, y: top + 2 * HALF, width: 3.2, height: 4 * HALF }));
    }
  } else {
    const clef = CLEF_GLYPHS[staff.clef];
    if (clef) {
      group.append(
        svgEl(
          "text",
          { class: "clef-glyph", x: 14, y: top + STAFF_HEIGHT + clef.dy, "font-size": clef.size },
          clef.glyph,
        ),
      );
    }
    if (staff.octave_shift) {
      group.append(
        svgEl(
          "text",
          { class: "octave-mark", x: 16, y: top + STAFF_HEIGHT + 18 },
          OCTAVE_MARKS[staff.octave_shift] ?? "",
        ),
      );
    }
    group.append(svgEl("text", { class: "staff-name", x: 8, y: top - 10 }, staff.name));
  }

  if (firstSystem) {
    group.append(svgEl("text", { class: "time-sig", x: 46, y: top + 4 * HALF - 1 }, "4"));
    group.append(svgEl("text", { class: "time-sig", x: 46, y: top + STAFF_HEIGHT - 1 }, "4"));
  }

  for (let bar = firstBar + 1; bar <= lastBar; bar++) {
    const x = LEFT + (bar - firstBar) * barWidth;
    group.append(svgEl("line", { class: "bar-line", x1: x, x2: x, y1: top, y2: top + STAFF_HEIGHT }));
  }
  for (let bar = firstBar; bar <= lastBar && topStaff; bar++) {
    group.append(
      svgEl(
        "text",
        { class: "bar-number", x: LEFT + (bar - firstBar) * barWidth + 4, y: top - 46 },
        String(bar + 1),
      ),
    );
  }

  const isFinal = lastBar === bars - 1;
  group.append(
    svgEl("line", {
      class: isFinal ? "bar-line final" : "bar-line",
      x1: right,
      x2: right,
      y1: top,
      y2: top + STAFF_HEIGHT,
    }),
  );
  if (isFinal) {
    group.append(
      svgEl("line", { class: "bar-line", x1: right - 5, x2: right - 5, y1: top, y2: top + STAFF_HEIGHT }),
    );
  }
}

function drawItems(
  group: SVGElement,
  staff: ScoreStaff,
  items: ScoreItem[],
  top: number,
  systemEnd: number,
  xOf: (beat: number) => number,
) {
  const yOf = (position: number) => top + STAFF_HEIGHT - position * HALF;
  const notes: PlacedNote[] = [];

  for (const item of items) {
    const x = xOf(item.start);
    if (item.rest) {
      drawRest(group, item, x, top, xOf);
      continue;
    }
    const positions = item.heads.map((h) => h.position);
    if (positions.length === 0) continue;
    const mean = positions.reduce((a, b) => a + b, 0) / positions.length;
    const up = staff.kind === "drums" || mean <= 4;
    const note: PlacedNote = {
      item,
      x,
      up,
      low: yOf(Math.min(...positions)),
      high: yOf(Math.max(...positions)),
      beams: BEAMS[item.value] ?? 0,
      beat: Math.floor(item.start + 1e-9),
    };
    drawHeads(group, staff, note, yOf);
    notes.push(note);
  }

  drawStemsAndBeams(group, notes);
  drawTies(group, notes, yOf, systemEnd, xOf);
  drawTuplets(group, notes);
}

function drawRest(group: SVGElement, item: ScoreItem, x: number, top: number, xOf: (beat: number) => number) {
  const middle = top + 4 * HALF;
  if (item.value === "whole") {
    const centre = xOf(item.start + 2);
    group.append(
      svgEl("rect", { class: "rest-block", x: centre - 6, y: top + 2 * HALF, width: 12, height: 5 }),
    );
  } else if (item.value === "half") {
    group.append(svgEl("rect", { class: "rest-block", x: x - 6, y: middle - 5, width: 12, height: 5 }));
  } else if (item.value === "quarter") {
    group.append(
      svgEl("path", {
        class: "rest-stroke",
        d: `M${x - 2} ${middle - 11} L${x + 4} ${middle - 4} L${x - 1} ${middle + 1} L${x + 5} ${middle + 7} Q${x - 3} ${middle + 4} ${x + 1} ${middle + 12}`,
      }),
    );
  } else {
    const hooks = BEAMS[item.value] ?? 1;
    const topY = middle - 8;
    const bottomY = middle + 6 + hooks * 5;
    const stemTop = x + 4;
    const slope = 5 / (bottomY - topY);
    group.append(
      svgEl("line", {
        class: "rest-stroke",
        x1: stemTop,
        y1: topY,
        x2: stemTop - (bottomY - topY) * slope,
        y2: bottomY,
      }),
    );
    for (let hook = 0; hook < hooks; hook++) {
      const hookY = topY + hook * 6;
      const hookX = stemTop - (hookY - topY) * slope;
      group.append(svgEl("circle", { class: "rest-dot", cx: hookX - 6, cy: hookY + 2, r: 2.3 }));
      group.append(
        svgEl("path", {
          class: "rest-stroke",
          d: `M${hookX - 6} ${hookY + 2} Q${hookX - 2} ${hookY + 4} ${hookX} ${hookY}`,
        }),
      );
    }
  }
  for (let d = 0; d < item.dots; d++) {
    group.append(svgEl("circle", { class: "dot", cx: x + 10 + d * 5, cy: middle - HALF, r: 1.8 }));
  }
}

function drawHeads(group: SVGElement, staff: ScoreStaff, note: PlacedNote, yOf: (pos: number) => number) {
  const { item, x } = note;
  for (const head of item.heads) {
    const y = yOf(head.position);
    for (let ledger = 10; ledger <= head.position; ledger += 2) {
      group.append(
        svgEl("line", { class: "ledger", x1: x - 8, x2: x + 8, y1: yOf(ledger), y2: yOf(ledger) }),
      );
    }
    for (let ledger = -2; ledger >= head.position; ledger -= 2) {
      group.append(
        svgEl("line", { class: "ledger", x1: x - 8, x2: x + 8, y1: yOf(ledger), y2: yOf(ledger) }),
      );
    }

    if (head.notehead === "x") {
      group.append(
        svgEl("path", {
          class: "head-x",
          d: `M${x - 4} ${y - 4} L${x + 4} ${y + 4} M${x - 4} ${y + 4} L${x + 4} ${y - 4}`,
        }),
      );
    } else {
      group.append(
        svgEl("ellipse", {
          class: HOLLOW.has(item.value) ? "head hollow" : "head",
          cx: x,
          cy: y,
          rx: 5.4,
          ry: 3.9,
          transform: `rotate(-22 ${x} ${y})`,
        }),
      );
    }

    if (staff.kind === "drums" && head.velocity <= 50) {
      group.append(svgEl("text", { class: "ghost-mark", x: x - 12, y: y + 4 }, "("));
      group.append(svgEl("text", { class: "ghost-mark", x: x + 8, y: y + 4 }, ")"));
    }
    if (head.accidental && !item.tie_stop) {
      group.append(
        svgEl("text", { class: "accidental", x: x - 17, y: y + 5 }, head.accidental === "#" ? "♯" : "♭"),
      );
    }
    for (let d = 0; d < item.dots; d++) {
      group.append(
        svgEl("circle", {
          class: "dot",
          cx: x + 11 + d * 5,
          cy: head.position % 2 === 0 ? y - HALF : y,
          r: 1.8,
        }),
      );
    }
  }
}

function drawStemsAndBeams(group: SVGElement, notes: PlacedNote[]) {
  const groups: PlacedNote[][] = [];
  let current: PlacedNote[] = [];
  const flush = () => {
    if (current.length > 0) groups.push(current);
    current = [];
  };

  notes.forEach((note, i) => {
    const prev = notes[i - 1];
    const joins =
      prev &&
      note.beams > 0 &&
      prev.beams > 0 &&
      prev.beat === note.beat &&
      prev.up === note.up &&
      Math.abs(prev.item.start + prev.item.length - note.item.start) < 1e-6;
    if (!joins) flush();
    current.push(note);
  });
  flush();

  for (const members of groups) {
    const first = members[0];
    if (!first) continue;
    const beamed = members.length > 1;
    const up = first.up;
    const tip = up
      ? Math.min(...members.map((n) => n.high)) - STEM
      : Math.max(...members.map((n) => n.low)) + STEM;

    for (const note of members) {
      if (note.item.value === "whole") continue;
      const stemX = up ? note.x + 5 : note.x - 5;
      const from = up ? note.low - 1 : note.high + 1;
      const to = beamed ? tip : up ? note.high - STEM : note.low + STEM;
      group.append(svgEl("line", { class: "stem", x1: stemX, x2: stemX, y1: from, y2: to }));

      if (!beamed) {
        for (let f = 0; f < note.beams; f++) {
          const y = to + (up ? f * 7 : -f * 7);
          group.append(
            svgEl("path", { class: "flag", d: `M${stemX} ${y} q 9 ${up ? 5 : -5} 7 ${up ? 15 : -15}` }),
          );
        }
      }

      const markY = up ? to - 8 : note.high - 10;
      if (note.item.heads.some((h) => h.velocity >= 120)) {
        group.append(svgEl("text", { class: "accent", x: note.x - 4, y: markY }, ">"));
      }
      if (note.item.heads.some((h) => h.open)) {
        group.append(svgEl("circle", { class: "open-mark", cx: note.x + 1, cy: markY - 12, r: 3.4 }));
      }
    }

    if (beamed) drawBeams(group, members, tip, up);
  }
}

function drawBeams(group: SVGElement, members: PlacedNote[], tip: number, up: boolean) {
  const stemX = (n: PlacedNote) => (up ? n.x + 5 : n.x - 5);
  const levelY = (level: number) => (up ? tip + (level - 1) * 7 : tip - (level - 1) * 7 - 4);
  const deepest = Math.max(...members.map((n) => n.beams));

  for (let level = 1; level <= deepest; level++) {
    members.forEach((note, i) => {
      if (note.beams < level) return;
      const next = members[i + 1];
      const prev = members[i - 1];
      if (next && next.beams >= level) {
        group.append(
          svgEl("rect", {
            class: "beam",
            x: stemX(note),
            y: levelY(level),
            width: stemX(next) - stemX(note) + 1.4,
            height: 4,
          }),
        );
      } else if (!(prev && prev.beams >= level)) {
        const x = next ? stemX(note) : stemX(note) - 8;
        group.append(svgEl("rect", { class: "beam", x, y: levelY(level), width: 9, height: 4 }));
      }
    });
  }
}

function drawTies(
  group: SVGElement,
  notes: PlacedNote[],
  yOf: (pos: number) => number,
  systemEnd: number,
  xOf: (beat: number) => number,
) {
  notes.forEach((note, i) => {
    if (!note.item.tie_start) return;
    const next = notes[i + 1];
    const toX = next?.item.tie_stop
      ? next.x
      : xOf(Math.min(systemEnd, note.item.start + note.item.length)) - 4;
    for (const head of note.item.heads) {
      const y = yOf(head.position) + (note.up ? 6 : -6);
      const bend = note.up ? 7 : -7;
      group.append(
        svgEl("path", {
          class: "tie",
          d: `M${note.x + 4} ${y} Q ${(note.x + toX) / 2} ${y + bend} ${toX - 4} ${y}`,
        }),
      );
    }
  });
}

function drawTuplets(group: SVGElement, notes: PlacedNote[]) {
  let run: PlacedNote[] = [];
  const flush = () => {
    const first = run[0];
    const last = run.at(-1);
    if (first && last) {
      const middle = (first.x + last.x + 6) / 2;
      const y = first.up
        ? Math.min(...run.map((n) => n.high)) - STEM - 9
        : Math.max(...run.map((n) => n.low)) + STEM + 16;
      group.append(svgEl("text", { class: "tuplet", x: middle - 2, y }, "3"));
    }
    run = [];
  };

  for (const note of notes) {
    if (!note.item.tuplet) {
      flush();
      continue;
    }
    if (run[0] && run[0].beat !== note.beat) flush();
    run.push(note);
  }
  flush();
}

function buildLegend(pattern: CheckPatternResult, score: Score, legend: HTMLElement, noteText: string) {
  const noteheads = new Map<string, string>();
  for (const staff of score.staves.filter((s) => s.kind === "drums")) {
    for (const bar of staff.bars) {
      for (const item of bar) {
        for (const head of item.heads) {
          noteheads.set(head.track, head.notehead);
        }
      }
    }
  }

  for (const track of pattern.tracks.filter((t) => t.target.kind !== "channel")) {
    const chip = document.createElement("span");
    chip.className = "rounded-[2px] border border-te-ink bg-paper px-1.5 py-0.5 text-[11px]";
    chip.textContent = `${track.name}${noteheads.get(track.name) === "x" ? " ×" : ""}`;
    legend.append(chip);
  }

  for (const staff of score.staves.filter((s) => s.kind === "pitched")) {
    const chip = document.createElement("span");
    chip.className = "rounded-[2px] border border-te-ink bg-te-orange-soft px-1.5 py-0.5 text-[11px]";
    chip.textContent = `${staff.name} · ${staff.clef} clef${staff.octave_shift ? ` · ${OCTAVE_MARKS[staff.octave_shift] ?? ""}` : ""}`;
    legend.append(chip);
  }

  const note = document.createElement("span");
  note.className = "ml-auto text-[11px] text-te-muted";
  note.textContent = noteText;
  legend.append(note);
}

export function ScoreView() {
  const { messages } = useI18n();
  const pattern = useEditorStore((s) => s.pattern);
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLDivElement>(null);
  const playheadStateRef = useRef<{
    playheads: PlayheadLine[];
    xOf: (beat: number) => number;
    stepBeats: number;
  }>({
    playheads: [],
    xOf: () => LEFT,
    stepBeats: 0.25,
  });

  useEffect(() => {
    const container = svgContainerRef.current;
    const legend = legendRef.current;
    if (!container || !legend) return;
    container.replaceChildren();
    legend.replaceChildren();
    playheadStateRef.current.playheads = [];

    const score = pattern?.score;
    if (!pattern || !score || score.staves.length === 0) return;

    const { playheads, xOf } = buildScoreDom(score, container);
    buildLegend(pattern, score, legend, messages.beat.scoreLegendNote);
    playheadStateRef.current = { playheads, xOf, stepBeats: pattern.step_beats };
  }, [pattern, messages.beat.scoreLegendNote]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const studio = useStudioStore.getState();
      const ed = useEditorStore.getState();
      const step = computeActiveStep(studio.pass, ed.text, ed.name);
      const { playheads, xOf, stepBeats } = playheadStateRef.current;
      const beat = step === null ? null : step * stepBeats;
      for (const { line, from, to } of playheads) {
        if (beat !== null && beat >= from && beat < to) {
          const x = xOf(beat);
          line.setAttribute("x1", String(x));
          line.setAttribute("x2", String(x));
          line.setAttribute("visibility", "visible");
        } else {
          line.setAttribute("visibility", "hidden");
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (!pattern?.score?.staves.length) {
    return <p className="py-4 font-mono text-xs text-te-muted">{messages.beat.scoreWaiting}</p>;
  }

  return (
    <div className="space-y-2.5">
      <div
        ref={svgContainerRef}
        className="overflow-x-auto rounded-[5px] border border-te-ink/18 bg-white p-2.5"
      />
      <div ref={legendRef} className="flex flex-wrap items-center gap-1.5" />
    </div>
  );
}
