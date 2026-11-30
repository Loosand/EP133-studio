export type HardwareControlId =
  | "OUTPUT"
  | "INPUT"
  | "SYNC"
  | "MIDI"
  | "USB"
  | "VOLUME"
  | "SOUND"
  | "MAIN"
  | "TEMPO"
  | "KNOB_X"
  | "KNOB_Y"
  | "KEYS"
  | "FADER"
  | "FADER_SLIDER"
  | "SHIFT"
  | "GROUP_A"
  | "GROUP_B"
  | "GROUP_C"
  | "GROUP_D"
  | "SAMPLE"
  | "TIMING"
  | "FX"
  | "ERASE"
  | "MINUS"
  | "PLUS"
  | "RECORD"
  | "PLAY"
  | "PAD_DOT"
  | "PAD_0"
  | "PAD_ENTER"
  | "PAD_1"
  | "PAD_2"
  | "PAD_3"
  | "PAD_4"
  | "PAD_5"
  | "PAD_6"
  | "PAD_7"
  | "PAD_8"
  | "PAD_9";

export type ControlActionIntent = "press" | "hold" | "turn" | "slide" | "verified";

export interface ControlHighlight {
  id: HardwareControlId;
  intent: ControlActionIntent;
  label?: string;
}

export interface ScreenPreviewOverlay {
  digits: string;
  activeMode?: "main" | "tempo" | "sound" | "fx" | "keys" | null;
  caption: string;
}
