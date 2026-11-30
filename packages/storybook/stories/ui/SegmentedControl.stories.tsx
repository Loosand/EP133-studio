import { SegmentedControl, SegmentedControlItem } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { DemoCaption, DemoSection, DemoStack } from "./_doc-helpers";

const meta = {
  title: "Components/Segmented Control",
  component: SegmentedControl,
  tags: ["autodocs"],
  args: {
    variant: "dark",
    size: "sm",
  },
  argTypes: {
    variant: { control: "select", options: ["dark", "paper"] },
    size: { control: "select", options: ["xs", "sm"] },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Mutually exclusive pill selector for switching sequencer modes, banks (A/B/C/D), or view densities.",
      },
    },
  },
} satisfies Meta<typeof SegmentedControl>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <SegmentedControl {...args} defaultValue="pattern">
      <SegmentedControlItem value="pattern">Pattern</SegmentedControlItem>
      <SegmentedControlItem value="song">Song</SegmentedControlItem>
      <SegmentedControlItem value="sound">Sound</SegmentedControlItem>
    </SegmentedControl>
  ),
};

export const VariantsAndSizes: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      <DemoSection title="Dark Active Pill">
        <DemoStack>
          <SegmentedControl variant="dark" size="sm" defaultValue="A">
            <SegmentedControlItem value="A">A · Drums</SegmentedControlItem>
            <SegmentedControlItem value="B">B · Bass</SegmentedControlItem>
            <SegmentedControlItem value="C">C · Keys</SegmentedControlItem>
            <SegmentedControlItem value="D">D · FX</SegmentedControlItem>
          </SegmentedControl>
          <DemoCaption>variant="dark" size="sm"</DemoCaption>
        </DemoStack>
      </DemoSection>

      <DemoSection title="Paper Active Pill (Compact)">
        <DemoStack>
          <SegmentedControl variant="paper" size="xs" defaultValue="1/16">
            <SegmentedControlItem value="1/8">1/8</SegmentedControlItem>
            <SegmentedControlItem value="1/16">1/16</SegmentedControlItem>
            <SegmentedControlItem value="1/32">1/32</SegmentedControlItem>
            <SegmentedControlItem value="1/8t">1/8T</SegmentedControlItem>
          </SegmentedControl>
          <DemoCaption>variant="paper" size="xs"</DemoCaption>
        </DemoStack>
      </DemoSection>
    </div>
  ),
};

export const Controlled: Story = {
  render: () => {
    const [mode, setMode] = useState<"grid" | "score" | "piano">("grid");
    return (
      <div className="flex flex-col items-center gap-3">
        <SegmentedControl
          value={mode}
          onValueChange={(next) => {
            if (next) setMode(next);
          }}
        >
          <SegmentedControlItem value="grid">Step Grid</SegmentedControlItem>
          <SegmentedControlItem value="score">Score Sheet</SegmentedControlItem>
          <SegmentedControlItem value="piano">Piano Roll</SegmentedControlItem>
        </SegmentedControl>
        <span className="font-mono text-[11px] text-te-ink-2">
          Active Editor View: <strong className="text-te-ink">{mode}</strong>
        </span>
      </div>
    );
  },
};
