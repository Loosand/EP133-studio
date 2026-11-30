import { Knob } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { DemoSection, DemoStack } from "../ui/_doc-helpers";

const meta = {
  title: "Instrument/Knob",
  component: Knob,
  tags: ["autodocs"],
  args: {
    value: 62,
    onValueChange: () => {},
    min: 0,
    max: 100,
    step: 1,
    defaultValue: 50,
    label: "Cutoff",
    accent: "orange",
    size: "md",
    disabled: false,
  },
  argTypes: {
    value: { control: { type: "range", min: 0, max: 100, step: 1 } },
    accent: { control: "select", options: ["orange", "ink"] },
    size: { control: "select", options: ["sm", "md"] },
    disabled: { control: "boolean" },
  },
  parameters: {
    docs: {
      description: {
        component:
          "270-degree tactile rotary potentiometer supporting vertical drag, Shift fine-tune, mouse wheel, keyboard arrows, and double-click reset.",
      },
    },
  },
} satisfies Meta<typeof Knob>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => {
    const [value, setValue] = useState(args.value);
    return <Knob {...args} value={value} onValueChange={setValue} displayValue={`${value}%`} />;
  },
};

export const AccentsAndSizes: Story = {
  render: () => {
    const [a, setA] = useState(72);
    const [b, setB] = useState(40);
    const [c, setC] = useState(64);
    const [d, setD] = useState(25);
    return (
      <div className="flex flex-col gap-5">
        <DemoSection title="Sizes & Accents">
          <DemoStack className="gap-6">
            <Knob
              size="md"
              accent="orange"
              label="Orange md"
              value={a}
              onValueChange={setA}
              displayValue={a}
            />
            <Knob size="md" accent="ink" label="Ink md" value={b} onValueChange={setB} displayValue={b} />
            <Knob
              size="sm"
              accent="orange"
              label="Orange sm"
              value={c}
              onValueChange={setC}
              displayValue={c}
            />
            <Knob size="sm" accent="ink" label="Ink sm" value={d} onValueChange={setD} displayValue={d} />
            <Knob size="md" disabled label="Locked" value={50} onValueChange={() => {}} displayValue={50} />
          </DemoStack>
        </DemoSection>
      </div>
    );
  },
};

export const SynthBank: Story = {
  render: () => {
    const [cutoff, setCutoff] = useState(78);
    const [res, setRes] = useState(32);
    const [drive, setDrive] = useState(18);
    const [send, setSend] = useState(44);
    return (
      <div className="inline-flex items-start gap-6 rounded-[6px] border border-te-ink/15 bg-paper px-5 py-4 shadow-[var(--shadow-te-sm)]">
        <Knob
          label="LPF Cutoff"
          value={cutoff}
          defaultValue={78}
          onValueChange={setCutoff}
          displayValue={`${Math.round(80 + cutoff * 190)} Hz`}
        />
        <Knob
          label="Resonance"
          value={res}
          defaultValue={25}
          onValueChange={setRes}
          displayValue={`${res}%`}
        />
        <Knob
          label="Drive"
          accent="ink"
          value={drive}
          defaultValue={0}
          onValueChange={setDrive}
          displayValue={`+${(drive * 0.12).toFixed(1)} dB`}
        />
        <Knob
          label="Delay Send"
          accent="ink"
          value={send}
          defaultValue={40}
          onValueChange={setSend}
          displayValue={`${send}%`}
        />
      </div>
    );
  },
};
