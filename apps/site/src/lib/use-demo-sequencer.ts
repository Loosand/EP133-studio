"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getDemoSynth } from "@/lib/browser-synth";
import {
  clonePresetTracks,
  DEMO_PRESETS,
  demoBus,
  type DemoTrack,
  serializePatternText,
  velocityFromSymbol,
} from "@/lib/demo-studio";
import { parsePatternNotation } from "@ep133/core/pattern-parser";
import { webMidiManager } from "@/lib/web-midi";

export interface SavedLibraryItem {
  id: string;
  name: string;
  bpm: number;
  swing: number;
  tracks: DemoTrack[];
  updatedAt: number;
}

const STORAGE_KEY = "ep133_studio_library_v1";

export function useDemoSequencer() {
  const initial = DEMO_PRESETS[0]!;
  const [presetId, setPresetId] = useState(initial.id);
  const [patternName, setPatternName] = useState(initial.name);
  const [bpm, setBpm] = useState(initial.bpm);
  const [swing, setSwing] = useState(initial.swing);
  const [loop, setLoop] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [tracks, setTracks] = useState<DemoTrack[]>(() => clonePresetTracks(initial));
  const [library, setLibrary] = useState<SavedLibraryItem[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedLibraryItem[];
        if (Array.isArray(parsed)) setLibrary(parsed);
      }
    } catch {
      // Ignore storage errors in private mode.
    }
  }, []);

  const persistLibrary = useCallback((next: SavedLibraryItem[]) => {
    setLibrary(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const totalSteps = Math.max(16, tracks[0]?.symbols.length ?? 16);

  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const swingRef = useRef(swing);
  swingRef.current = swing;
  const loopRef = useRef(loop);
  loopRef.current = loop;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const totalStepsRef = useRef(totalSteps);
  totalStepsRef.current = totalSteps;
  const currentStepRef = useRef(currentStep);
  currentStepRef.current = currentStep;

  useEffect(() => {
    if (!playing) {
      demoBus.emitStep(null);
      return;
    }

    const synth = getDemoSynth();
    synth.enable();

    let step = 0;
    let timer = 0;

    const tick = () => {
      const len = totalStepsRef.current;
      const idx = step % len;
      setCurrentStep(idx);
      demoBus.emitStep(idx);

      const list = tracksRef.current;
      const hasSolo = list.some((t) => t.solo);
      const stepSec = 60 / Math.max(40, bpmRef.current) / 4;

      for (const tr of list) {
        if (tr.muted) continue;
        if (hasSolo && !tr.solo) continue;
        const gain = tr.gain ?? 1;
        if (gain <= 0.01) continue;
        const sym = tr.symbols[idx] ?? ".";
        const vel = velocityFromSymbol(sym);
        if (vel > 0) {
          const mixVel = Math.max(1, Math.min(127, Math.round(vel * gain)));
          const note = tr.notes?.[idx] ?? tr.note ?? 36;
          const chord = tr.chords?.[idx] ?? undefined;
          const durSteps = tr.durations?.[idx] ?? undefined;
          const durSec = durSteps ? durSteps * stepSec : undefined;
          synth.trigger(tr.role, mixVel, note, tr.pad, durSec, chord);
          const midiMs = Math.round((durSec ?? 0.12) * 1000);
          if (chord && chord.length > 0) {
            for (const cn of chord) webMidiManager.sendNote(cn, mixVel, midiMs, 0);
          } else {
            webMidiManager.sendNote(note, mixVel, midiMs, 0);
          }
          demoBus.emitNote({
            pad: tr.pad,
            role: tr.role,
            note,
            velocity: mixVel,
            on: true,
            kind: "play",
            label: tr.name,
          });
        }
      }

      if (!loopRef.current && idx === len - 1) {
        timer = window.setTimeout(() => {
          setPlaying(false);
          setCurrentStep(0);
          demoBus.emitStep(null);
        }, Math.max(50, (60 / Math.max(40, bpmRef.current) / 4) * 1000));
        return;
      }

      const baseMs = (60 / Math.max(40, bpmRef.current) / 4) * 1000;
      const swingFactor = (swingRef.current - 50) / 50;
      const nextDelay = idx % 2 === 0 ? baseMs * (1 + swingFactor * 0.45) : baseMs * (1 - swingFactor * 0.45);
      step = (idx + 1) % len;
      timer = window.setTimeout(tick, Math.max(45, nextDelay));
    };

    tick();
    return () => {
      window.clearTimeout(timer);
      demoBus.emitStep(null);
    };
  }, [playing]);

  const selectPreset = useCallback((id: string, autoPlay = false) => {
    const found = DEMO_PRESETS.find((p) => p.id === id) ?? DEMO_PRESETS[0];
    if (!found) return;
    setPresetId(found.id);
    setPatternName(found.name);
    setBpm(found.bpm);
    setSwing(found.swing);
    setTracks(clonePresetTracks(found));
    if (autoPlay) setPlaying(true);
  }, []);

  const togglePlay = useCallback(() => {
    setPlaying((p) => !p);
  }, []);

  const toggleLoop = useCallback(() => {
    setLoop((l) => !l);
  }, []);

  const setBars = useCallback((bars: 1 | 2 | 4) => {
    const nextLen = bars * 16;
    setTracks((prev) =>
      prev.map((tr) => {
        const out: string[] = [];
        const src = tr.symbols.length > 0 ? tr.symbols : Array<string>(16).fill(".");
        const srcLen = src.length;
        for (let i = 0; i < nextLen; i++) {
          out.push(src[i % srcLen] ?? ".");
        }
        const notes = tr.notes
          ? Array.from({ length: nextLen }, (_, i) => tr.notes?.[i % srcLen] ?? null)
          : undefined;
        const durations = tr.durations
          ? Array.from({ length: nextLen }, (_, i) => tr.durations?.[i % srcLen] ?? null)
          : undefined;
        const chords = tr.chords
          ? Array.from({ length: nextLen }, (_, i) => {
              const c = tr.chords?.[i % srcLen];
              return c ? [...c] : null;
            })
          : undefined;
        return { ...tr, symbols: out, notes, durations, chords };
      }),
    );
  }, []);

  const updateStep = useCallback((trackIdx: number, stepIdx: number, nextSym: string) => {
    setTracks((prev) =>
      prev.map((tr, i) => {
        if (i !== trackIdx) return tr;
        const copy = [...tr.symbols];
        copy[stepIdx] = nextSym;
        return { ...tr, symbols: copy };
      }),
    );
  }, []);

  const toggleMute = useCallback((trackIdx: number) => {
    setTracks((prev) => prev.map((tr, i) => (i === trackIdx ? { ...tr, muted: !tr.muted } : tr)));
  }, []);

  const toggleSolo = useCallback((trackIdx: number) => {
    setTracks((prev) => prev.map((tr, i) => (i === trackIdx ? { ...tr, solo: !tr.solo } : tr)));
  }, []);

  const updateTrackGain = useCallback((trackIdx: number, gain: number) => {
    const clamped = Math.max(0, Math.min(1.2, gain));
    setTracks((prev) => prev.map((tr, i) => (i === trackIdx ? { ...tr, gain: clamped } : tr)));
  }, []);

  const rewind = useCallback(() => {
    setPlaying(false);
    setCurrentStep(0);
    demoBus.emitStep(null);
  }, []);

  const addTrack = useCallback((name: string, pad: string, role: string, note: number) => {
    setTracks((prev) => {
      const len = Math.max(16, prev[0]?.symbols.length ?? 16);
      return [
        ...prev,
        {
          id: `${role}-${Date.now()}`,
          name,
          pad,
          role,
          note,
          symbols: Array<string>(len).fill("."),
        },
      ];
    });
  }, []);

  const removeTrack = useCallback((trackIdx: number) => {
    setTracks((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== trackIdx)));
  }, []);

  const recordPadHit = useCallback((pad: string, role: string, note: number) => {
    const step = currentStepRef.current % Math.max(1, totalStepsRef.current);
    setTracks((prev) => {
      const idx = prev.findIndex((t) => t.pad === pad);
      if (idx >= 0) {
        return prev.map((t, i) => {
          if (i !== idx) return t;
          const nextSym = [...t.symbols];
          nextSym[step] = "X";
          return { ...t, symbols: nextSym };
        });
      }
      const roleIdx = prev.findIndex((t) => t.role === role);
      const targetIdx = roleIdx >= 0 ? roleIdx : prev.length - 1;
      if (targetIdx < 0) return prev;
      return prev.map((t, i) => {
        if (i !== targetIdx) return t;
        const nextSym = [...t.symbols];
        nextSym[step] = "X";
        return { ...t, pad, note, symbols: nextSym };
      });
    });
  }, []);

  const applyNotationText = useCallback((text: string, autoPlay = false): string | null => {
    const res = parsePatternNotation(text);
    if (res.error) return res.error;
    setBpm(res.bpm);
    setSwing(res.swing);
    setTracks(res.tracks);
    if (autoPlay) setPlaying(true);
    return null;
  }, []);

  const saveToLibrary = useCallback(() => {
    const cleanName = patternName.trim() || `beat_${Math.round(bpm)}`;
    const item: SavedLibraryItem = {
      id: `${cleanName}-${Date.now()}`,
      name: cleanName,
      bpm,
      swing,
      tracks: tracks.map((t) => ({
        ...t,
        symbols: [...t.symbols],
        notes: t.notes ? [...t.notes] : undefined,
        durations: t.durations ? [...t.durations] : undefined,
        chords: t.chords ? t.chords.map((c) => (c ? [...c] : null)) : undefined,
      })),
      updatedAt: Date.now(),
    };
    const next = [item, ...library.filter((x) => x.name !== cleanName)].slice(0, 12);
    persistLibrary(next);
  }, [bpm, library, patternName, persistLibrary, swing, tracks]);

  const loadFromLibrary = useCallback((item: SavedLibraryItem) => {
    setPatternName(item.name);
    setBpm(item.bpm);
    setSwing(item.swing);
    setTracks(
      item.tracks.map((t) => ({
        ...t,
        symbols: [...t.symbols],
        notes: t.notes ? [...t.notes] : undefined,
        durations: t.durations ? [...t.durations] : undefined,
        chords: t.chords ? t.chords.map((c) => (c ? [...c] : null)) : undefined,
      })),
    );
  }, []);

  const deleteFromLibrary = useCallback(
    (id: string) => {
      persistLibrary(library.filter((x) => x.id !== id));
    },
    [library, persistLibrary],
  );

  const getNotationText = useCallback(
    () => serializePatternText(bpm, swing, tracks),
    [bpm, swing, tracks],
  );

  return {
    presetId,
    patternName,
    setPatternName,
    bpm,
    swing,
    loop,
    playing,
    currentStep,
    totalSteps,
    bars: (totalSteps >= 64 ? 4 : totalSteps >= 32 ? 2 : 1) as 1 | 2 | 4,
    tracks,
    library,
    setBpm,
    setSwing,
    setBars,
    selectPreset,
    togglePlay,
    toggleLoop,
    updateStep,
    toggleMute,
    toggleSolo,
    updateTrackGain,
    rewind,
    addTrack,
    removeTrack,
    recordPadHit,
    applyNotationText,
    saveToLibrary,
    loadFromLibrary,
    deleteFromLibrary,
    getNotationText,
  };
}
