"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getDemoSynth } from "@/lib/browser-synth";
import {
  clonePresetTracks,
  DEMO_PRESETS,
  demoBus,
  type DemoTrack,
  velocityFromSymbol,
} from "@/lib/demo-studio";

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

  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const swingRef = useRef(swing);
  swingRef.current = swing;
  const loopRef = useRef(loop);
  loopRef.current = loop;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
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
      const idx = step % 16;
      setCurrentStep(idx);
      demoBus.emitStep(idx);

      for (const tr of tracksRef.current) {
        const sym = tr.symbols[idx] ?? ".";
        const vel = velocityFromSymbol(sym);
        if (vel > 0) {
          const note = tr.note ?? 36;
          synth.trigger(tr.role, vel, note);
          demoBus.emitNote({
            pad: tr.pad,
            role: tr.role,
            note,
            velocity: vel,
            on: true,
            kind: "play",
            label: tr.name,
          });
        }
      }

      if (!loopRef.current && idx === 15) {
        timer = window.setTimeout(() => {
          setPlaying(false);
          setCurrentStep(0);
          demoBus.emitStep(null);
        }, Math.max(55, (60 / Math.max(40, bpmRef.current) / 4) * 1000));
        return;
      }

      const baseMs = (60 / Math.max(40, bpmRef.current) / 4) * 1000;
      const swingFactor = (swingRef.current - 50) / 50;
      const nextDelay = idx % 2 === 0 ? baseMs * (1 + swingFactor * 0.45) : baseMs * (1 - swingFactor * 0.45);
      step = (idx + 1) % 16;
      timer = window.setTimeout(tick, Math.max(50, nextDelay));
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

  const recordPadHit = useCallback((pad: string, role: string, note: number) => {
    const step = currentStepRef.current % 16;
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
      // If pad isn't already a lane, map into the closest matching role lane or last lane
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

  return {
    presetId,
    patternName,
    bpm,
    swing,
    loop,
    playing,
    currentStep,
    tracks,
    setBpm,
    setSwing,
    selectPreset,
    togglePlay,
    toggleLoop,
    updateStep,
    recordPadHit,
  };
}
