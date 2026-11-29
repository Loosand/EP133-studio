import { afterEach, describe, expect, it, vi } from "vitest";
import { CommandError, command, exportScore, fetchSampleWav, getState } from "../client";

describe("api client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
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

  it("fetches current state without using the browser cache", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ ok: true, result: { playing: null } }),
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(getState()).resolves.toEqual({ playing: null });
    expect(fetchMock).toHaveBeenCalledWith("/api/state", { cache: "no-store" });
  });

  it("reads a score attachment and encodes the export target", async () => {
    const bytes = new Uint8Array([0x4d, 0x54, 0x68, 0x64]);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(bytes, {
        headers: { "Content-Disposition": 'attachment; filename="verse.mid"', "Content-Type": "audio/midi" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(exportScore("midi", "a+b")).resolves.toEqual({
      bytes: bytes.buffer,
      filename: "verse.mid",
      mime: "audio/midi",
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/midi?what=a%2Bb");
  });

  it("passes the preview option and cancellation through to the sample request", async () => {
    const signal = new AbortController().signal;
    const fetchMock = vi.fn().mockResolvedValue(new Response(new Uint8Array([1])));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchSampleWav(42, { preview: true, signal })).resolves.toMatchObject({
      filename: "042.wav",
      mime: "audio/wav",
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/sample.wav?slot=42&preview=1", { signal });
  });

  it("reports a rejected binary request as an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            ok: false,
            error: "sample preview superseded",
          },
          { status: 409 },
        ),
      ),
    );
    await expect(fetchSampleWav(42)).rejects.toThrow("sample preview superseded");
  });
});
