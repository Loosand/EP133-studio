import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
  NumberInputScrubArea,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { DemoStack } from "./_doc-helpers";

const meta = {
  title: "Components/Number Input",
  component: NumberInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Precision numeric input with stepper buttons, keyboard arrows, and an interactive drag-to-scrub label area (`NumberInputScrubArea`).",
      },
    },
  },
} satisfies Meta<typeof NumberInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => {
    const [bpm, setBpm] = useState(120);
    return (
      <NumberInput value={bpm} onValueChange={(v) => v !== null && setBpm(v)} min={40} max={240} step={0.5}>
        <NumberInputScrubArea>Tempo (BPM)</NumberInputScrubArea>
        <NumberInputGroup>
          <NumberInputDecrement />
          <NumberInputControl />
          <NumberInputIncrement />
        </NumberInputGroup>
      </NumberInput>
    );
  },
};

export const StudioParameters: Story = {
  render: () => {
    const [bpm, setBpm] = useState(108);
    const [swing, setSwing] = useState(54);
    const [gain, setGain] = useState(-3);
    return (
      <DemoStack className="gap-5">
        <NumberInput value={bpm} onValueChange={(v) => v !== null && setBpm(v)} min={40} max={240} step={1}>
          <NumberInputScrubArea>BPM</NumberInputScrubArea>
          <NumberInputGroup>
            <NumberInputDecrement />
            <NumberInputControl />
            <NumberInputIncrement />
          </NumberInputGroup>
        </NumberInput>

        <NumberInput
          value={swing}
          onValueChange={(v) => v !== null && setSwing(v)}
          min={50}
          max={75}
          step={1}
        >
          <NumberInputScrubArea>Swing %</NumberInputScrubArea>
          <NumberInputGroup>
            <NumberInputDecrement />
            <NumberInputControl />
            <NumberInputIncrement />
          </NumberInputGroup>
        </NumberInput>

        <NumberInput value={gain} onValueChange={(v) => v !== null && setGain(v)} min={-24} max={12} step={1}>
          <NumberInputScrubArea>Trim (dB)</NumberInputScrubArea>
          <NumberInputGroup>
            <NumberInputDecrement />
            <NumberInputControl />
            <NumberInputIncrement />
          </NumberInputGroup>
        </NumberInput>
      </DemoStack>
    );
  },
};
