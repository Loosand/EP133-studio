import { demoBus } from "@/lib/demo-studio";
import { noteToPad } from "@/lib/ep133-device";

export interface MidiPortInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export interface MidiConnectionState {
  supported: boolean;
  connected: boolean;
  inputs: MidiPortInfo[];
  outputs: MidiPortInfo[];
  selectedInputId: string | null;
  selectedOutputId: string | null;
  deviceName: string | null;
  error: string | null;
}

const HARDWARE_REGEX = /ep-?133|k\.?o\.?\s*ii|teenage/i;

class WebMidiManager {
  private access: MIDIAccess | null = null;
  private selectedInputId: string | null = null;
  private selectedOutputId: string | null = null;
  private hwNoteHandler: ((note: number, velocity: number, padLabel: string | null) => void) | null = null;
  private listeners = new Set<(state: MidiConnectionState) => void>();

  isSupported(): boolean {
    return typeof navigator !== "undefined" && typeof navigator.requestMIDIAccess === "function";
  }

  onChange(fn: (state: MidiConnectionState) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setHardwareNoteHandler(fn: ((note: number, velocity: number, padLabel: string | null) => void) | null): void {
    this.hwNoteHandler = fn;
  }

  getState(): MidiConnectionState {
    if (!this.isSupported()) {
      return {
        supported: false,
        connected: false,
        inputs: [],
        outputs: [],
        selectedInputId: null,
        selectedOutputId: null,
        deviceName: null,
        error: null,
      };
    }

    const inputs: MidiPortInfo[] = [];
    const outputs: MidiPortInfo[] = [];
    if (this.access) {
      for (const inp of this.access.inputs.values()) {
        inputs.push({ id: inp.id, name: inp.name ?? "MIDI Input", manufacturer: inp.manufacturer ?? "" });
      }
      for (const out of this.access.outputs.values()) {
        outputs.push({ id: out.id, name: out.name ?? "MIDI Output", manufacturer: out.manufacturer ?? "" });
      }
    }

    const chosenOut = outputs.find((o) => o.id === this.selectedOutputId);
    const chosenIn = inputs.find((i) => i.id === this.selectedInputId);
    const connected = Boolean(this.access && (chosenOut || chosenIn));

    return {
      supported: true,
      connected,
      inputs,
      outputs,
      selectedInputId: this.selectedInputId,
      selectedOutputId: this.selectedOutputId,
      deviceName: chosenOut?.name ?? chosenIn?.name ?? null,
      error: null,
    };
  }

  private emit() {
    const st = this.getState();
    for (const fn of this.listeners) fn(st);
  }

  async connect(): Promise<MidiConnectionState> {
    if (!this.isSupported()) {
      return { ...this.getState(), error: "Web MIDI requires Chrome, Edge, or Arc over HTTPS/localhost." };
    }
    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      this.access = access;
      access.onstatechange = () => this.syncPorts();
      this.syncPorts();
      return this.getState();
    } catch (err) {
      return {
        ...this.getState(),
        error: err instanceof Error ? err.message : "MIDI permission denied.",
      };
    }
  }

  private syncPorts() {
    if (!this.access) return;
    const ins = Array.from(this.access.inputs.values());
    const outs = Array.from(this.access.outputs.values());

    if (!this.selectedInputId || !ins.some((p) => p.id === this.selectedInputId)) {
      const ep = ins.find((p) => HARDWARE_REGEX.test(p.name ?? ""));
      this.selectInput(ep?.id ?? ins[0]?.id ?? null);
    } else {
      this.attachInputListener();
    }

    if (!this.selectedOutputId || !outs.some((p) => p.id === this.selectedOutputId)) {
      const ep = outs.find((p) => HARDWARE_REGEX.test(p.name ?? ""));
      this.selectedOutputId = ep?.id ?? outs[0]?.id ?? null;
    }

    this.emit();
  }

  selectInput(id: string | null) {
    if (this.access) {
      for (const inp of this.access.inputs.values()) {
        inp.onmidimessage = null;
      }
    }
    this.selectedInputId = id;
    this.attachInputListener();
    this.emit();
  }

  selectOutput(id: string | null) {
    this.selectedOutputId = id;
    this.emit();
  }

  disconnect() {
    if (this.access) {
      for (const inp of this.access.inputs.values()) {
        inp.onmidimessage = null;
      }
    }
    this.selectedInputId = null;
    this.selectedOutputId = null;
    this.access = null;
    this.emit();
  }

  private attachInputListener() {
    if (!this.access || !this.selectedInputId) return;
    const inp = this.access.inputs.get(this.selectedInputId);
    if (!inp) return;
    inp.onmidimessage = (msg) => {
      const data = msg.data;
      if (!data || data.length < 3) return;
      const status = data[0] ?? 0;
      const note = data[1] ?? 0;
      const vel = data[2] ?? 0;
      const cmd = status & 0xf0;
      if (cmd === 0x90 && vel > 0) {
        const pad = noteToPad(note);
        demoBus.emitNote({
          pad: pad?.label ?? "A.",
          role: "hw",
          note,
          velocity: vel,
          on: true,
          kind: "press",
          label: pad ? `${pad.label} HW` : `n${note}`,
        });
        this.hwNoteHandler?.(note, vel, pad?.label ?? null);
      }
    };
  }

  sendNote(note: number, velocity: number, durationMs = 110, channel = 0): void {
    if (!this.access || !this.selectedOutputId) return;
    const out = this.access.outputs.get(this.selectedOutputId);
    if (!out) return;
    const ch = Math.max(0, Math.min(15, channel));
    const n = Math.max(0, Math.min(127, Math.round(note)));
    const v = Math.max(1, Math.min(127, Math.round(velocity)));
    try {
      out.send([0x90 | ch, n, v]);
      window.setTimeout(() => {
        try {
          out.send([0x80 | ch, n, 0]);
        } catch {
          // Ignore disconnected port during scheduled note off.
        }
      }, durationMs);
    } catch {
      // Ignore send errors if device unplugged mid-pass.
    }
  }
}

export const webMidiManager = new WebMidiManager();
