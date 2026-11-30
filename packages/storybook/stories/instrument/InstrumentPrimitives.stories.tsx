import {
  BinderTabs,
  ClipCapsule,
  type ClipCurvePoint,
  CoachRing,
  ComboDiagram,
  CommandTape,
  type CommandTapeEntry,
  Fader,
  InkWave,
  InstrumentSection,
  Knob,
  LcdReadout,
  MemoryDial,
  RulerBar,
  StatusPill,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

const meta = {
  title: "Instrument/TE Drafting Primitives",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Teenage Engineering drafting-plate instrument primitives built on @ui-sdk/react and @theme tokens.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const DEMO_PEAKS = [
  0.12, 0.45, 0.94, 0.72, 0.36, 0.24, 0.58, 0.88, 0.41, 0.19, 0.65, 0.32, 0.16, 0.79, 0.48, 0.21,
  0.54, 0.38, 0.15, 0.08,
];

const DEMO_TAPE: CommandTapeEntry[] = [
  {
    id: "op-1",
    tool: "beat.set_pattern",
    summary: "Written 96 BPM Bossa Tape lo-fi groove on Bank A",
    timestamp: "23:10:04",
    status: "done",
    canAudition: true,
    canLocate: true,
    canUndo: true,
  },
  {
    id: "op-2",
    tool: "synth.morph",
    summary: "Blend EP-KICK-014 + SUB-808 at 38% warmth",
    timestamp: "23:10:12",
    status: "running",
    canAudition: true,
  },
];

export const Overview: Story = {
  render: () => {
    const [bpm, setBpm] = useState(96);
    const [tab, setTab] = useState("kick");
    const [cutoff, setCutoff] = useState(64);
    const [res, setRes] = useState(28);
    const [drive, setDrive] = useState(42);
    const [atk, setAtk] = useState(8);
    const [dec, setDec] = useState(52);
    const [sus, setSus] = useState(74);
    const [rel, setRel] = useState(34);
    const [curve, setCurve] = useState<ClipCurvePoint[]>([
      { x: 0.04, y: 0.28 },
      { x: 0.35, y: 0.68 },
      { x: 0.62, y: 0.45 },
      { x: 0.92, y: 0.82 },
    ]);
    const [tape, setTape] = useState<CommandTapeEntry[]>(DEMO_TAPE);
    const [coachDone, setCoachDone] = useState(false);

    return (
      <div className="flex flex-col gap-5 bg-ground p-5">
        <InstrumentSection
          index="01"
          title="LCD Readout & Status"
          variant="flush"
          actions={
            <div className="flex items-center gap-2">
              <StatusPill tone="active" label="Agent Writing" pulse />
              <StatusPill tone="hardware" label="USB MIDI · SYNC" />
            </div>
          }
        >
          <div className="flex flex-wrap items-center gap-3">
            <LcdReadout
              label="BPM"
              value={bpm}
              onValueChange={setBpm}
              min={40}
              max={240}
              step={1}
              defaultValue={96}
              tone="orange"
            />
            <LcdReadout label="BAR" value="01.02.4" tone="white" />
            <LcdReadout label="RATE" value="46.875" unit="kHz" tone="blue" />
            <MemoryDial usedMb={42.1} totalMb={128} label="RAM" />
          </div>
        </InstrumentSection>

        <InstrumentSection index="02" title="PROJECT.01 Ruler & Clip Capsules">
          <div className="flex flex-col gap-2">
            <RulerBar
              cornerContent={<LcdReadout value={bpm} tone="white" size="sm" />}
              playheadRatio={0.34}
              scenes={[
                { id: "s1", label: "INTRO (S.01)", bars: 2, active: true },
                { id: "s2", label: "VERSE (S.02)", bars: 4, repeats: 2 },
                { id: "s3", label: "BREAK (S.03)", bars: 2 },
              ]}
            />
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              <ClipCapsule
                kind="midi-grid"
                label="MIDI OUT CH 1"
                selected
                lanes={3}
                totalSteps={16}
                steps={[
                  { lane: 0, step: 0, accent: true },
                  { lane: 0, step: 4 },
                  { lane: 0, step: 8, accent: true },
                  { lane: 1, step: 2, length: 2 },
                  { lane: 1, step: 10, length: 2 },
                  { lane: 2, step: 0, length: 4 },
                  { lane: 2, step: 8, length: 4 },
                ]}
              />
              <ClipCapsule kind="ink-wave" label="SAMPLE 1" peaks={DEMO_PEAKS} stereo progress={0.4} />
              <ClipCapsule
                kind="automation-curve"
                label="FADER"
                points={curve}
                onPointChange={(idx, nextY) =>
                  setCurve((prev) => prev.map((pt, i) => (i === idx ? { ...pt, y: nextY } : pt)))
                }
              />
            </div>
          </div>
        </InstrumentSection>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <InstrumentSection index="03" title="Tri-Color Knobs & Vertical ADSR">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-center gap-4">
                <Knob
                  cap="white"
                  label="Cutoff"
                  value={cutoff}
                  onValueChange={setCutoff}
                  displayValue={`${cutoff}%`}
                />
                <Knob
                  cap="orange"
                  label="Resonance"
                  value={res}
                  onValueChange={setRes}
                  displayValue={`${res}%`}
                />
                <Knob
                  cap="ink"
                  accent="ink"
                  label="Drive"
                  value={drive}
                  onValueChange={setDrive}
                  displayValue={`${drive}dB`}
                />
              </div>
              <div className="flex items-end gap-2">
                <Fader label="ATK" value={atk} onValueChange={setAtk} displayValue={`${atk}ms`} trackHeight="sm" />
                <Fader label="DEC" value={dec} onValueChange={setDec} displayValue={`${dec}ms`} trackHeight="sm" />
                <Fader label="SUS" value={sus} onValueChange={setSus} displayValue={`${sus}%`} trackHeight="sm" />
                <Fader label="REL" value={rel} onValueChange={setRel} displayValue={`${rel}ms`} trackHeight="sm" />
              </div>
            </div>
          </InstrumentSection>

          <InstrumentSection index="04" title="EP Sample Tool Binder Tabs & InkWave">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-1 flex-col gap-2">
                <InkWave peaks={DEMO_PEAKS} framed progress={0.45} height={36} />
                <ComboDiagram
                  steps={[
                    { type: "key", label: "SOUND", tone: "orange", gesture: "hold" },
                    { type: "op", symbol: "+" },
                    { type: "key", label: "A", tone: "chassis" },
                    { type: "op", symbol: "→" },
                    { type: "knob", label: "X", direction: "cw" },
                  ]}
                  caption="Hold SOUND and turn X knob to adjust pitch."
                />
              </div>
              <BinderTabs
                value={tab}
                onValueChange={setTab}
                items={[
                  { value: "kick", label: "KICK", range: "1–99" },
                  { value: "snare", label: "SNARE", range: "100–199" },
                  { value: "perc", label: "PERC", range: "300–399" },
                  { value: "sfx", label: "SFX", range: "900–999", dark: true },
                ]}
              />
            </div>
          </InstrumentSection>
        </div>

        <InstrumentSection index="05" title="Agent Command Tape & Coach Overlay">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_140px]">
            <CommandTape
              entries={tape}
              onUndo={(id) =>
                setTape((prev) =>
                  prev.map((e) => (e.id === id ? { ...e, status: "undone", canUndo: false } : e)),
                )
              }
            />
            <div className="relative h-20 rounded-sm border border-line bg-te-chassis">
              <CoachRing
                stepNumber={1}
                xPercent={30}
                yPercent={50}
                active={!coachDone}
                completed={coachDone}
                onClick={() => setCoachDone((d) => !d)}
              />
              <CoachRing stepNumber={2} xPercent={72} yPercent={50} active={coachDone} />
            </div>
          </div>
        </InstrumentSection>
      </div>
    );
  },
};
