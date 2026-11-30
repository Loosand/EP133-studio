import type { ControlActionIntent, ControlHighlight, HardwareControlId } from "@/domain/learn/types";

export const ALL_HARDWARE_CONTROL_IDS: readonly HardwareControlId[] = [
  "OUTPUT",
  "INPUT",
  "SYNC",
  "MIDI",
  "USB",
  "VOLUME",
  "SOUND",
  "MAIN",
  "TEMPO",
  "KNOB_X",
  "KNOB_Y",
  "KEYS",
  "FADER",
  "FADER_SLIDER",
  "SHIFT",
  "GROUP_A",
  "GROUP_B",
  "GROUP_C",
  "GROUP_D",
  "SAMPLE",
  "TIMING",
  "FX",
  "ERASE",
  "MINUS",
  "PLUS",
  "RECORD",
  "PLAY",
  "PAD_DOT",
  "PAD_0",
  "PAD_ENTER",
  "PAD_1",
  "PAD_2",
  "PAD_3",
  "PAD_4",
  "PAD_5",
  "PAD_6",
  "PAD_7",
  "PAD_8",
  "PAD_9",
] as const;

export const CONTROL_LABELS: Record<HardwareControlId, string> = {
  OUTPUT: "OUTPUT",
  INPUT: "INPUT",
  SYNC: "SYNC",
  MIDI: "MIDI",
  USB: "USB",
  VOLUME: "VOLUME",
  SOUND: "SOUND",
  MAIN: "MAIN",
  TEMPO: "TEMPO",
  KNOB_X: "X",
  KNOB_Y: "Y",
  KEYS: "KEYS",
  FADER: "FADER",
  FADER_SLIDER: "FADER",
  SHIFT: "SHIFT",
  GROUP_A: "GROUP A",
  GROUP_B: "GROUP B",
  GROUP_C: "GROUP C",
  GROUP_D: "GROUP D",
  SAMPLE: "SAMPLE",
  TIMING: "TIMING",
  FX: "FX",
  ERASE: "ERASE",
  MINUS: "−",
  PLUS: "+",
  RECORD: "RECORD",
  PLAY: "PLAY",
  PAD_DOT: "PAD .",
  PAD_0: "PAD 0",
  PAD_ENTER: "ENTER",
  PAD_1: "PAD 1",
  PAD_2: "PAD 2",
  PAD_3: "PAD 3",
  PAD_4: "PAD 4",
  PAD_5: "PAD 5",
  PAD_6: "PAD 6",
  PAD_7: "PAD 7",
  PAD_8: "PAD 8",
  PAD_9: "PAD 9",
};

export const IGNORED_BACKTICK_TOKENS = new Set<string>(["FMT", "TE032AS001"]);

const BACKTICK_TO_CONTROL: Record<string, HardwareControlId> = {
  OUTPUT: "OUTPUT",
  INPUT: "INPUT",
  SYNC: "SYNC",
  MIDI: "MIDI",
  USB: "USB",
  VOLUME: "VOLUME",
  SOUND: "SOUND",
  EDIT: "SOUND",
  MAIN: "MAIN",
  COMMIT: "MAIN",
  TEMPO: "TEMPO",
  LOOP: "TEMPO",
  X: "KNOB_X",
  KNOB_X: "KNOB_X",
  "KNOB X": "KNOB_X",
  Y: "KNOB_Y",
  KNOB_Y: "KNOB_Y",
  "KNOB Y": "KNOB_Y",
  KEYS: "KEYS",
  FADER: "FADER",
  SHIFT: "SHIFT",
  A: "GROUP_A",
  B: "GROUP_B",
  C: "GROUP_C",
  D: "GROUP_D",
  SAMPLE: "SAMPLE",
  CHOP: "SAMPLE",
  TIMING: "TIMING",
  CORRECT: "TIMING",
  FX: "FX",
  ERASE: "ERASE",
  SYSTEM: "ERASE",
  "−": "MINUS",
  "-": "MINUS",
  "+": "PLUS",
  RECORD: "RECORD",
  PLAY: "PLAY",
  ".": "PAD_DOT",
  "0": "PAD_0",
  ENTER: "PAD_ENTER",
  "1": "PAD_1",
  "2": "PAD_2",
  "3": "PAD_3",
  "4": "PAD_4",
  "5": "PAD_5",
  "6": "PAD_6",
  "7": "PAD_7",
  "8": "PAD_8",
  "9": "PAD_9",
};

export const CONTROL_TO_CHAPTER_MAP: Record<HardwareControlId, string> = {
  OUTPUT: "1.1",
  INPUT: "1.1",
  MIDI: "1.1",
  USB: "1.1",
  SYNC: "1.2",
  VOLUME: "2",
  SOUND: "8.1",
  MAIN: "8.3",
  TEMPO: "8.4",
  KNOB_X: "4.6",
  KNOB_Y: "4.6",
  KEYS: "9.3",
  FADER: "4.5",
  FADER_SLIDER: "4.5",
  SHIFT: "4.4",
  GROUP_A: "4.1",
  GROUP_B: "4.1",
  GROUP_C: "4.1",
  GROUP_D: "4.1",
  SAMPLE: "4.8",
  TIMING: "4.7",
  FX: "11",
  ERASE: "9.6",
  MINUS: "4.3",
  PLUS: "4.3",
  RECORD: "9.1",
  PLAY: "9",
  PAD_DOT: "4.2",
  PAD_0: "4.2",
  PAD_ENTER: "4.2",
  PAD_1: "4.2",
  PAD_2: "4.2",
  PAD_3: "4.2",
  PAD_4: "4.2",
  PAD_5: "4.2",
  PAD_6: "4.2",
  PAD_7: "4.2",
  PAD_8: "4.2",
  PAD_9: "4.2",
};

const HOLD_VERB_RE = /(按住|同时按住|长按|持续按|\bhold(?:ing)?\b)\s*$/i;
const TURN_VERB_RE = /(转动|旋转|拧|\bturn(?:ing)?\b|\brotate\b)\s*$/i;
const SLIDE_VERB_RE = /(推高|推低|推拉|推动|滑动|上推|下拉|\bslid(?:e|ing)\b|\bmove\b)\s*(?:the\s*)?$/i;

const INTENT_PRIORITY: Record<ControlActionIntent, number> = {
  verified: 4,
  hold: 3,
  turn: 2,
  slide: 2,
  press: 1,
};

const PAD_NUM_TO_ID: Record<string, HardwareControlId> = {
  "1": "PAD_1",
  "2": "PAD_2",
  "3": "PAD_3",
  "4": "PAD_4",
  "5": "PAD_5",
  "6": "PAD_6",
  "7": "PAD_7",
  "8": "PAD_8",
  "9": "PAD_9",
};

export function resolveBacktickControl(rawToken: string): HardwareControlId | null {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();
  if (IGNORED_BACKTICK_TOKENS.has(upper)) return null;
  return BACKTICK_TO_CONTROL[upper] ?? null;
}

function stripFencedCodeBlocks(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let inFence = false;
  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) out.push(line);
  }
  return out.join("\n");
}

function inferIntentBefore(clause: string, index: number, id: HardwareControlId): ControlActionIntent {
  const prefix = clause.slice(Math.max(0, index - 20), index);
  if (HOLD_VERB_RE.test(prefix)) return "hold";
  if (TURN_VERB_RE.test(prefix)) return "turn";
  if (SLIDE_VERB_RE.test(prefix)) return "slide";
  if (id === "KNOB_X" || id === "KNOB_Y" || id === "VOLUME") return "turn";
  if (id === "FADER_SLIDER") return "slide";
  return "press";
}

function upsertControl(
  map: Map<HardwareControlId, ControlHighlight>,
  id: HardwareControlId,
  intent: ControlActionIntent,
): void {
  const existing = map.get(id);
  if (!existing) {
    map.set(id, { id, intent });
    return;
  }
  if (INTENT_PRIORITY[intent] > INTENT_PRIORITY[existing.intent]) {
    existing.intent = intent;
  }
}

export function extractControlsFromMarkdown(markdown: string): ControlHighlight[] {
  const cleaned = stripFencedCodeBlocks(markdown);
  const clauses = cleaned.split(/[。！？.!?\n;；]+/);
  const result = new Map<HardwareControlId, ControlHighlight>();

  for (const clause of clauses) {
    if (!clause.trim()) continue;
    const clauseHighlights: Array<{ pos: number; id: HardwareControlId; intent: ControlActionIntent }> = [];
    let hasBacktickFader = false;

    for (const match of clause.matchAll(/`([^`]+)`/g)) {
      const id = resolveBacktickControl(match[1] ?? "");
      if (!id) continue;
      if (id === "FADER") hasBacktickFader = true;
      const pos = match.index ?? 0;
      clauseHighlights.push({ pos, id, intent: inferIntentBefore(clause, pos, id) });
    }

    for (const match of clause.matchAll(/橙色旋钮|\borange knob\b/gi)) {
      const pos = match.index ?? 0;
      clauseHighlights.push({ pos, id: "KNOB_X", intent: inferIntentBefore(clause, pos, "KNOB_X") });
    }

    for (const match of clause.matchAll(/灰色旋钮|黑色旋钮|\bgre[ay] knob\b|\bblack knob\b/gi)) {
      const pos = match.index ?? 0;
      clauseHighlights.push({ pos, id: "KNOB_Y", intent: inferIntentBefore(clause, pos, "KNOB_Y") });
    }

    if (!hasBacktickFader) {
      for (const match of clause.matchAll(/推子|\bfader\b/gi)) {
        const pos = match.index ?? 0;
        clauseHighlights.push({
          pos,
          id: "FADER_SLIDER",
          intent: inferIntentBefore(clause, pos, "FADER_SLIDER"),
        });
      }
    }

    for (const match of clause.matchAll(/(?:打击垫\s*([1-9])(?![–\-—~])|\bpad\s+([1-9])(?![–\-—~])\b)/gi)) {
      const num = match[1] ?? match[2];
      const padId = num ? PAD_NUM_TO_ID[num] : undefined;
      if (!padId) continue;
      const pos = match.index ?? 0;
      clauseHighlights.push({ pos, id: padId, intent: inferIntentBefore(clause, pos, padId) });
    }

    clauseHighlights.sort((a, b) => a.pos - b.pos);
    for (const item of clauseHighlights) {
      upsertControl(result, item.id, item.intent);
    }
  }

  return Array.from(result.values());
}

const INTENT_VERB_ZH: Record<ControlActionIntent, string> = {
  hold: "按住",
  press: "点按",
  turn: "转动",
  slide: "推拉",
  verified: "已完成",
};

const INTENT_VERB_EN: Record<ControlActionIntent, string> = {
  hold: "HOLD",
  press: "PRESS",
  turn: "TURN",
  slide: "SLIDE",
  verified: "DONE",
};

export function formatControlGuideText(
  controls: readonly ControlHighlight[],
  locale: "zh-CN" | "en",
): string | null {
  if (controls.length === 0) return null;
  const verbs = locale === "zh-CN" ? INTENT_VERB_ZH : INTENT_VERB_EN;
  const parts = controls
    .slice(0, 4)
    .map((ctrl) => `${verbs[ctrl.intent]} ${ctrl.label ?? CONTROL_LABELS[ctrl.id]}`);
  return parts.join(" + ");
}
