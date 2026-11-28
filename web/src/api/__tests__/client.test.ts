import { afterEach, describe, expect, it, vi } from "vitest";
import { CommandError, command, getState, midiUrl, musicxmlUrl, sampleWavUrl } from "../client";

describe("api client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends X-Koii-Studio header and unwraps ok payload", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ ok: true, result: 600 }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const slot = await command("suggest_slot");
    expect(slot).toBe(600);
    expect(fetchMock).toHaveBeenCalledWith("/api/suggest_slot", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Koii-Studio": "1" },
      body: "{}",
    });
  });

  it("throws CommandError with notation issues when ok is false", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: async () => ({
          ok: false,
          error: "line 1: bad step",
          issues: [{ line: 1, column: 9, message: "unexpected 'v'" }],
        }),
      }),
    );

    await expect(command("check", { text: "kick: x.v." })).rejects.toMatchObject({
      name: "CommandError",
      message: "line 1: bad step",
      issues: [{ line: 1, column: 9, message: "unexpected 'v'" }],
    });
    expect(new CommandError("x")).toBeInstanceOf(Error);
  });

  it("fetches /api/state and builds download URLs", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: async () => ({ ok: true, result: { playing: null } }),
      }),
    );
    await expect(getState()).resolves.toEqual({ playing: null });
    expect(midiUrl("verse x2")).toBe("/api/midi?what=verse%20x2");
    expect(musicxmlUrl("a+b")).toBe("/api/musicxml?what=a%2Bb");
    expect(sampleWavUrl(42)).toBe("/api/sample.wav?slot=42");
  });
});
