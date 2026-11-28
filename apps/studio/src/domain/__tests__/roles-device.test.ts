import { noteName, noteToPad, padToNote } from "@ep133/core/device";
import { describe, expect, it } from "vitest";
import { roleForName, roleForPad, roleForTrack } from "../roles";

describe("device & roles", () => {
  it("maps MIDI notes 36..83 <-> EP-133 pads A..D", () => {
    expect(noteToPad(36)).toEqual({ group: "A", key: ".", label: "A." });
    expect(noteToPad(38)).toEqual({ group: "A", key: "Enter", label: "AEnter" });
    expect(noteToPad(47)).toEqual({ group: "A", key: "9", label: "A9" });
    expect(noteToPad(48)).toEqual({ group: "B", key: ".", label: "B." });
    expect(noteToPad(83)).toEqual({ group: "D", key: "9", label: "D9" });
    expect(noteToPad(35)).toBeNull();
    expect(noteToPad(84)).toBeNull();

    expect(padToNote("A.")).toBe(36);
    expect(padToNote("CEnter")).toBe(62);
    expect(padToNote("D9")).toBe(83);
  });

  it("formats note names with C4 = 60", () => {
    expect(noteName(60)).toBe("C4");
    expect(noteName(36)).toBe("C2");
    expect(noteName(39)).toBe("Eb2");
  });

  it("guesses instrument roles by name, pad, and track target", () => {
    expect(roleForName("kick")).toBe("kick");
    expect(roleForName("hh1")).toBe("hat");
    expect(roleForName("ch2")).toBe("hat");
    expect(roleForName("chord")).toBe("keys");
    expect(roleForPad("A.")).toBe("kick");
    expect(roleForPad("B4")).toBe("bass");
    expect(roleForPad("C1")).toBe("keys");
    expect(roleForTrack({ name: "sub", target: { kind: "channel", label: "ch2" } })).toBe("bass");
    expect(roleForTrack({ name: "mystery", target: { kind: "channel", label: "ch2" } })).toBe("bass");
    expect(roleForTrack({ name: "lead", target: { kind: "channel", label: "ch3" } })).toBe("keys");
    expect(roleForTrack({ name: "keys", target: { kind: "channel", label: "ch3" } })).toBe("keys");
  });
});
