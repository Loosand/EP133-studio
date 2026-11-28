import {
  addTrack,
  emptyModel,
  isHit,
  modelFromPattern,
  modelToText,
  normaliseHolds,
  patternLength,
  repeatTo,
  setBars,
  velocityOf,
} from "@ep133/core/model";
import { describe, expect, it } from "vitest";
import type { ParsedPattern } from "@/api/types";

describe("model", () => {
  it("computes velocities and hit predicates", () => {
    expect(velocityOf("x")).toBe(100);
    expect(velocityOf("X")).toBe(127);
    expect(velocityOf("o")).toBe(50);
    expect(velocityOf("9")).toBe(127);
    expect(velocityOf("1")).toBe(14);
    expect(velocityOf(".")).toBeNull();
    expect(velocityOf("-")).toBeNull();
    expect(isHit("x")).toBe(true);
    expect(isHit("5")).toBe(true);
    expect(isHit(".")).toBe(false);
  });

  it("normalises holds that do not follow a hit or hold", () => {
    expect(normaliseHolds(["-", "x", "-", "-", ".", "-"])).toEqual([".", "x", "-", "-", ".", "."]);
  });

  it("repeats shorter patterns to target length", () => {
    expect(repeatTo(["x", "."], 6)).toEqual(["x", ".", "x", ".", "x", "."]);
  });

  it("serializes emptyModel and round-trips ParsedPattern", () => {
    const model = emptyModel();
    const text = modelToText(model);
    expect(text).toContain("@bpm 96");
    expect(text).toContain("@swing 54");
    expect(text).toContain("kick:  x...|..x.|..x.|....");

    const parsed: ParsedPattern = {
      bpm: 110,
      swing: 50,
      grid: "1/8",
      steps_per_beat: 2,
      step_beats: 0.5,
      length: 8,
      beats: 4,
      maps: { bass: "ch2" },
      warnings: [],
      source: "",
      tracks: [
        {
          name: "bass",
          target: { kind: "channel", label: "ch2", note: null, channel: 2 },
          symbols: [..."x..x..x."],
          notes: ["C1", "Eb1", "G0"],
          midi_notes: [[24], [27], [19]],
          line: 1,
        },
      ],
    };

    const from = modelFromPattern(parsed);
    const out = modelToText(from);
    expect(out).toContain("@bpm 110");
    expect(out).not.toContain("@swing");
    expect(out).toContain("@grid 1/8");
    expect(out).toContain("@map bass = ch2");
    expect(out).toContain("bass: x.|.x|..|x.");
    expect(out).toContain("bass notes: C1 Eb1 G0");
  });

  it("adjusts bars and adds unique tracks", () => {
    const model = emptyModel();
    setBars(model, 2);
    expect(patternLength(model)).toBe(32);

    addTrack(model, "kick", false);
    addTrack(model, "bass", true);
    const names = model.tracks.map((t) => t.name);
    expect(names).toContain("kick2");
    expect(names).toContain("bass");
    expect(model.tracks.find((t) => t.name === "bass")?.notes).toBe("C1");
  });
});
