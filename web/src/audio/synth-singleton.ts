import { BrowserSynth } from "@/audio/browser-synth";

let singleton: BrowserSynth | null = null;

export function getBrowserSynth(): BrowserSynth {
  if (!singleton) {
    singleton = new BrowserSynth();
  }
  return singleton;
}
