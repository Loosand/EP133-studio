import { describe, expect, it } from "vitest";
import { arrangementText, parseArrangement } from "../arranger";

describe("arranger", () => {
  it("parses layered sections and repeats", () => {
    const res = parseArrangement("intro x2, verse+bass x4, chorus");
    expect(res.error).toBeUndefined();
    expect(res.sections).toEqual([
      { layers: ["intro"], repeat: 2 },
      { layers: ["verse", "bass"], repeat: 4 },
      { layers: ["chorus"], repeat: 1 },
    ]);
    expect(arrangementText(res.sections ?? [])).toBe("intro x2, verse+bass x4, chorus");
  });

  it("supports unicode multiply sign and comments", () => {
    const res = parseArrangement("a+b+c x3\nd, e ×2 # trailing comment");
    expect(res.sections).toEqual([
      { layers: ["a", "b", "c"], repeat: 3 },
      { layers: ["d"], repeat: 1 },
      { layers: ["e"], repeat: 2 },
    ]);
  });

  it("rejects invalid repeats and malformed items", () => {
    expect(parseArrangement("verse x0").error).toContain("1–999");
    expect(parseArrangement("verse x1000").error).toContain("1–999");
    expect(parseArrangement("bad name").error).toContain("can't read");
    expect(parseArrangement("a++b").error).toContain("can't read");
    expect(parseArrangement("x2").error).toBeUndefined(); // 'x2' is a valid pattern name
    expect(parseArrangement("verse x").error).toContain("can't read");
  });
});
