import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeviceIdentityPanel } from "@/components/device/DeviceIdentityPanel";
import { MidiMonitorPanel } from "@/components/device/MidiMonitorPanel";
import { PadBankSnapshotPanel } from "@/components/device/PadBankSnapshotPanel";
import { SamplesBackupAliasesPanel } from "@/components/device/SamplesBackupAliasesPanel";
import { useDeviceStore } from "@/stores/device-store";
import { usePadsStore } from "@/stores/pads-store";
import { realtimeBus } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

describe("M5 device view components", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    window.localStorage.clear();
    Element.prototype.getAnimations = () => [];
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    vi.stubGlobal(
      "AudioContext",
      class FakeAudioContext {
        decodeAudioData = vi.fn().mockResolvedValue({
          length: 256,
          duration: 0.005,
          sampleRate: 46875,
          numberOfChannels: 1,
          getChannelData: () => new Float32Array(256),
        });
        close = vi.fn().mockResolvedValue(undefined);
      },
    );

    fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/state")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: useStudioStore.getState().server }),
        };
      }
      if (url.includes("/api/backup_status")) {
        return { ok: true, status: 200, json: async () => ({ ok: true, result: { running: false } }) };
      }
      if (url === "/api/pads") {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: {
              project: 6,
              pads: [
                { pad: "A.", sound: null },
                { pad: "A1", sound: 618 },
              ],
            },
          }),
        };
      }
      if (url.includes("/api/samples")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: {
              sounds: [
                {
                  slot: 701,
                  name: "custom snare",
                  bytes: 32000,
                  seconds: 0.35,
                  channels: 1,
                  samplerate: 46875,
                  root: "none",
                  playmode: "oneshot",
                  crc: 0x0a0b0c0d,
                  ours: true,
                },
              ],
              occupied: 1,
              empty: 998,
              bytes: 32000,
            },
          }),
        };
      }
      if (url.includes("/api/sample.wav")) {
        return {
          ok: true,
          status: 200,
          arrayBuffer: async () => new ArrayBuffer(64),
        };
      }
      if (url.includes("/api/design_for_slot")) {
        return { ok: true, status: 200, json: async () => ({ ok: true, result: null }) };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, result: "ok" }) };
    });
    vi.stubGlobal("fetch", fetchMock);

    useStudioStore.setState({
      view: "device",
      server: {
        connection: { connected: true, port: "EP-133", channel: 1, simulated: false, listening: true },
        ports: ["EP-133"],
        port_error: null,
        playing: null,
        library: { patterns: [{ name: "intro", text: "kick: x..." }], songs: [] },
        kit: {
          aliases: { kick: "A.", sub: "A0" },
          custom: { sub: "A0" },
          pads: [{ pad: "A.", note: 36, project_1_sound: "808 kick", aliases: ["kick"] }],
        },
        activity: [],
        pass: null,
      },
    });
    usePadsStore.setState({
      project: null,
      pads: {},
      deviceSelection: null,
      loaded: false,
      loading: false,
      statusError: false,
    });
    useDeviceStore.setState({
      midiLog: [],
      midiPaused: false,
      midiShowNoteOff: false,
      midiTotalHits: 0,
      listing: null,
      loadingSamples: false,
      samplesError: null,
      query: "",
      onlyOurs: false,
      selectedSlot: null,
      waveBuffer: null,
      waveMessage: "Choose a sample to inspect",
      slotDesign: null,
      backup: null,
      backupBusy: false,
      backupChecked: false,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders DeviceIdentityPanel, PadBankSnapshotPanel, and MidiMonitorPanel", async () => {
    render(
      <div>
        <DeviceIdentityPanel />
        <PadBankSnapshotPanel />
        <MidiMonitorPanel />
      </div>,
    );

    expect(screen.getByText("CONNECTED")).toBeInTheDocument();
    expect(screen.getByTitle("A.: Unread")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Read EP-133" }));
    const emptyPad = await screen.findByTitle("A.: Empty");
    expect(screen.getByTitle("A1: #618")).toBeInTheDocument();
    expect(screen.queryByText("808 kick")).not.toBeInTheDocument();

    realtimeBus.emitDeviceNote({
      type: "device_note",
      time: 1700000000,
      on: true,
      note: 36,
      channel: 1,
      velocity: 120,
    });

    await waitFor(() => {
      expect(screen.getByText(/v120/)).toBeInTheDocument();
      expect(screen.getByText("1 hits")).toBeInTheDocument();
    });

    fireEvent.click(emptyPad);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/audition",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ sound: "A." }),
        }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/disconnect", expect.anything());
    });
  });

  it("renders SamplesBackupAliasesPanel, loads library, inspects sample, and saves alias", async () => {
    render(<SamplesBackupAliasesPanel />);

    fireEvent.click(screen.getByRole("button", { name: "Read library" }));
    await waitFor(() => {
      expect(screen.getByText("custom snare")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /custom snare/i }));
    await waitFor(() => {
      expect(screen.getByText("701 custom snare")).toBeInTheDocument();
    });

    // Double-press delete uploaded sample
    fireEvent.click(screen.getByRole("button", { name: "Delete upload" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete slot 701?" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/delete_upload",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ slot: 701 }),
        }),
      );
    });

    // Add custom alias
    fireEvent.change(screen.getByRole("textbox", { name: "Alias name" }), {
      target: { value: "perc" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/set_alias",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ name: "perc", target: "A." }),
        }),
      );
    });
  });
});
