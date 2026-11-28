export type InstrumentRole =
  | "kick"
  | "snare"
  | "rim"
  | "clap"
  | "openhat"
  | "hat"
  | "ride"
  | "crash"
  | "tom"
  | "perc"
  | "bass"
  | "keys"
  | "other";

const NAME_ROLES: ReadonlyArray<readonly [RegExp, InstrumentRole]> = [
  [/^(kick|bassdrum)|^bd\d*$/, "kick"],
  [/^snare|^sd\d*$/, "snare"],
  [/^rim/, "rim"],
  [/^clap|^cp\d*$/, "clap"],
  [/^(openhat|open)|^oh\d*$/, "openhat"],
  [/^(hat|hihat|closedhat)|^(hh|ch)\d*$/, "hat"],
  [/^(ride)/, "ride"],
  [/^(crash|cymbal|splash|china)/, "crash"],
  [/^(tom)/, "tom"],
  [/^(tambo|tambourine|perc|bongo|conga|handdrum|shaker|cowbell|clave|cabasa|guiro|agogo)/, "perc"],
  [/^(bass|sub)/, "bass"],
  [/^(keys|piano|chord|lead|synth|organ|pad|strings|melody)/, "keys"],
];

const FACTORY_PAD_ROLES: Record<string, InstrumentRole> = {
  "A.": "kick",
  A0: "kick",
  AEnter: "clap",
  A1: "snare",
  A2: "snare",
  A3: "rim",
  A4: "perc",
  A5: "hat",
  A6: "openhat",
  A7: "perc",
  A8: "ride",
  A9: "crash",
};

export function roleForName(name: string | null | undefined): InstrumentRole | null {
  const lower = (name || "").toLowerCase();
  for (const [pattern, role] of NAME_ROLES) {
    if (pattern.test(lower)) return role;
  }
  return null;
}

export function roleForPad(label: string | null | undefined): InstrumentRole {
  if (!label) return "other";
  if (label in FACTORY_PAD_ROLES) return FACTORY_PAD_ROLES[label] ?? "other";
  if (label[0] === "B") return "bass";
  if (label[0] === "C") return "keys";
  return "other";
}

export function roleForTrack(track: {
  name: string;
  target?: { kind?: string; label?: string } | null;
}): InstrumentRole {
  if (track.target?.kind === "channel") {
    return roleForName(track.name) === "keys" ? "keys" : "bass";
  }
  return roleForName(track.name) ?? roleForPad(track.target?.label);
}
