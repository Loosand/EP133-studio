import { Slider } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { DemoSection, DemoStack } from "./_doc-helpers";

const meta = {
  title: "Components/Slider",
  component: Slider,
  tags: ["autodocs"],
  args: {
    value: 64,
    onValueChange: () => {},
    min: 0,
    max: 100,
    step: 1,
    orientation: "horizontal",
    accent: "orange",
    disabled: false,
  },
  argTypes: {
    value: { control: { type: "range", min: 0, max: 100, step: 1 } },
    accent: { control: "select", options: ["orange", "ink"] },
    orientation: { control: "select", options: ["horizontal", "vertical"] },
    disabled: { control: "boolean" },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Accessible horizontal or vertical continuous slider built on `@ui-sdk/react/slider`, supporting keyboard arrow steps and touch dragging.",
      },
    },
  },
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => {
    const [val, setVal] = useState(args.value);
    return (
      <div className="flex w-64 flex-col gap-2">
        <Slider {...args} value={val} onValueChange={setVal} aria-label="Sample level" />
        <div className="flex justify-between font-mono text-[11px] text-te-muted">
          <span>Level</span>
          <span className="font-num font-bold text-te-ink">{val}%</span>
        </div>
      </div>
    );
  },
};

export const RangesAndAccents: Story = {
  render: () => {
    const [cutoff, setCutoff] = useState(72);
    const [res, setRes] = useState(28);
    const [pan, setPan] = useState(0);
    return (
      <div className="flex w-72 flex-col gap-5">
        <DemoSection title="Orange Signal Accent">
          <Slider value={cutoff} onValueChange={setCutoff} accent="orange" aria-label="Filter cutoff" />
        </DemoSection>
        <DemoSection title="Ink Accent · Bipolar Range (-50..50)">
          <Slider
            value={pan}
            onValueChange={setPan}
            min={-50}
            max={50}
            accent="ink"
            aria-label="Stereo pan"
          />
        </DemoSection>
        <DemoSection title="Vertical Orientation">
          <DemoStack className="gap-6 pl-2">
            <Slider
              orientation="vertical"
              value={cutoff}
              onValueChange={setCutoff}
              accent="orange"
              aria-label="Send FX"
            />
            <Slider
              orientation="vertical"
              value={res}
              onValueChange={setRes}
              accent="ink"
              aria-label="Dry gain"
            />
            <Slider
              orientation="vertical"
              value={50}
              onValueChange={() => {}}
              disabled
              aria-label="Locked slider"
            />
          </DemoStack>
        </DemoSection>
      </div>
    );
  },
};
