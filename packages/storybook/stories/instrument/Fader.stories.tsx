import { Fader } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { DemoSection, DemoStack } from "../ui/_doc-helpers";

const meta = {
  title: "Instrument/Fader",
  component: Fader,
  tags: ["autodocs"],
  args: {
    value: 74,
    onValueChange: () => {},
    min: 0,
    max: 100,
    step: 1,
    orientation: "vertical",
    accent: "orange",
    label: "LVL",
    disabled: false,
  },
  argTypes: {
    value: { control: { type: "range", min: 0, max: 100, step: 1 } },
    accent: { control: "select", options: ["orange", "ink"] },
    orientation: { control: "select", options: ["vertical", "horizontal"] },
    disabled: { control: "boolean" },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Hardware-style channel fader with recessed groove track and grooved keycap thumb, suited for ADSR envelopes and group mix levels.",
      },
    },
  },
} satisfies Meta<typeof Fader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => {
    const [val, setVal] = useState(args.value);
    return <Fader {...args} value={val} onValueChange={setVal} displayValue={`${val}%`} />;
  },
};

export const AccentsAndOrientations: Story = {
  render: () => {
    const [v1, setV1] = useState(80);
    const [v2, setV2] = useState(45);
    const [h, setH] = useState(60);
    return (
      <div className="flex flex-col gap-5">
        <DemoSection title="Vertical Accents">
          <DemoStack className="gap-6">
            <Fader accent="orange" label="A · DRUM" value={v1} onValueChange={setV1} displayValue={v1} />
            <Fader accent="ink" label="B · BASS" value={v2} onValueChange={setV2} displayValue={v2} />
            <Fader disabled label="LOCKED" value={50} onValueChange={() => {}} displayValue={50} />
          </DemoStack>
        </DemoSection>
        <DemoSection title="Horizontal Crossfader">
          <div className="w-64">
            <Fader
              orientation="horizontal"
              accent="orange"
              label="X-FADE"
              value={h}
              onValueChange={setH}
              displayValue={h}
            />
          </div>
        </DemoSection>
      </div>
    );
  },
};

export const AdsrEnvelope: Story = {
  render: () => {
    const [attack, setAttack] = useState(6);
    const [decay, setDecay] = useState(48);
    const [sustain, setSustain] = useState(72);
    const [release, setRelease] = useState(34);
    return (
      <div className="inline-flex items-end gap-5 rounded-[6px] border border-te-ink/15 bg-paper px-5 py-4 shadow-[var(--shadow-te-sm)]">
        <Fader label="ATK" value={attack} onValueChange={setAttack} displayValue={`${attack}ms`} />
        <Fader label="DEC" value={decay} onValueChange={setDecay} displayValue={`${decay * 4}ms`} />
        <Fader
          label="SUS"
          accent="ink"
          value={sustain}
          onValueChange={setSustain}
          displayValue={`${sustain}%`}
        />
        <Fader
          label="REL"
          accent="ink"
          value={release}
          onValueChange={setRelease}
          displayValue={`${release * 6}ms`}
        />
      </div>
    );
  },
};
