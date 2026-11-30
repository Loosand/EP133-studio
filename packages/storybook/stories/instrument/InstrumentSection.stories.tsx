import { Button, Fader, InstrumentSection, Knob, StatusPill } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

const meta = {
  title: "Instrument/Instrument Section",
  component: InstrumentSection,
  tags: ["autodocs"],
  args: {
    index: "01",
    title: "Amp & Filter",
    subtitle: "Pad A7 · Kick 808",
    collapsible: false,
    children: null,
  },
  argTypes: {
    collapsible: { control: "boolean" },
    index: { control: "text" },
    title: { control: "text" },
    subtitle: { control: "text" },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Numbered hardware module header + surface wrapper (`InstrumentSection`) with optional actions and collapsible disclosure body.",
      },
    },
  },
} satisfies Meta<typeof InstrumentSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <InstrumentSection
      {...args}
      className="w-[460px] max-w-full"
      actions={<StatusPill tone="good" label="Ready" />}
    >
      <p className="text-xs text-te-ink-2">
        Modular numbered panel container for DSP sections, sequencer sub-grids, and device panels.
      </p>
    </InstrumentSection>
  ),
};

export const WithControls: Story = {
  render: () => {
    const [atk, setAtk] = useState(4);
    const [rel, setRel] = useState(38);
    const [cutoff, setCutoff] = useState(74);
    const [res, setRes] = useState(28);
    return (
      <InstrumentSection
        index="02"
        title="Voice Sculptor"
        subtitle="Envelope & Low-Pass"
        collapsible
        defaultOpen
        className="w-[460px] max-w-full"
        actions={
          <Button
            size="xs"
            variant="subtle"
            onClick={() => {
              setAtk(4);
              setRel(38);
              setCutoff(74);
              setRes(28);
            }}
          >
            Reset
          </Button>
        }
      >
        <div className="flex flex-wrap items-center justify-around gap-4 py-1">
          <Fader label="ATK" value={atk} onValueChange={setAtk} displayValue={`${atk}ms`} />
          <Fader label="REL" accent="ink" value={rel} onValueChange={setRel} displayValue={`${rel * 5}ms`} />
          <Knob label="Cutoff" value={cutoff} onValueChange={setCutoff} displayValue={`${cutoff}%`} />
          <Knob label="Resonance" accent="ink" value={res} onValueChange={setRes} displayValue={`${res}%`} />
        </div>
      </InstrumentSection>
    );
  },
};
