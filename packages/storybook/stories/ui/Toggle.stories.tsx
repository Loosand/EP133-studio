import { Toggle } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { HeadphonesIcon, LockIcon, RepeatIcon, Volume2Icon } from "lucide-react";
import { useState } from "react";
import { DemoCaption, DemoSection, DemoStack } from "./_doc-helpers";

const meta = {
  title: "Components/Toggle",
  component: Toggle,
  tags: ["autodocs"],
  args: {
    children: "Loop",
    variant: "default",
    size: "sm",
    defaultPressed: false,
    disabled: false,
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "hardware", "accent", "accent-soft", "dark", "icon"],
    },
    size: {
      control: "select",
      options: ["2xs", "xs", "sm", "default", "icon-sm"],
    },
    defaultPressed: { control: "boolean" },
    disabled: { control: "boolean" },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Stateful latching button for mute/solo, loop arm, hardware shift lock, and toolbar toggles.",
      },
    },
  },
} satisfies Meta<typeof Toggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const VariantsAndSizes: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      <DemoSection title="Variants (Pressed State)">
        <DemoStack>
          <Toggle variant="default" defaultPressed>
            Default
          </Toggle>
          <Toggle variant="hardware" defaultPressed>
            Hardware
          </Toggle>
          <Toggle variant="accent" defaultPressed>
            Accent
          </Toggle>
          <Toggle variant="accent-soft" defaultPressed>
            Accent Soft
          </Toggle>
          <Toggle variant="dark" defaultPressed>
            Dark
          </Toggle>
          <Toggle variant="icon" size="icon-sm" defaultPressed aria-label="Monitor audio">
            <Volume2Icon className="size-3.5" aria-hidden="true" />
          </Toggle>
        </DemoStack>
      </DemoSection>

      <DemoSection title="Sizes">
        <DemoStack>
          <div className="flex flex-col items-center gap-1">
            <Toggle size="2xs" variant="accent" defaultPressed>
              M
            </Toggle>
            <DemoCaption>2xs</DemoCaption>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Toggle size="xs" variant="dark" defaultPressed>
              SOLO
            </Toggle>
            <DemoCaption>xs</DemoCaption>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Toggle size="sm" variant="hardware" defaultPressed>
              LOOP
            </Toggle>
            <DemoCaption>sm</DemoCaption>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Toggle size="default" variant="default" defaultPressed>
              QUANTIZE
            </Toggle>
            <DemoCaption>default</DemoCaption>
          </div>
        </DemoStack>
      </DemoSection>
    </div>
  ),
};

export const TransportGroup: Story = {
  render: () => {
    const [loop, setLoop] = useState(true);
    const [solo, setSolo] = useState(false);
    const [lock, setLock] = useState(false);
    return (
      <DemoStack className="rounded-[6px] border border-te-ink/14 bg-te-chassis p-2.5">
        <Toggle variant="hardware" pressed={loop} onPressedChange={setLoop}>
          <RepeatIcon className="size-3" aria-hidden="true" />
          Loop
        </Toggle>
        <Toggle variant="accent-soft" pressed={solo} onPressedChange={setSolo}>
          <HeadphonesIcon className="size-3" aria-hidden="true" />
          Cue
        </Toggle>
        <Toggle variant="dark" pressed={lock} onPressedChange={setLock}>
          <LockIcon className="size-3" aria-hidden="true" />
          Shift Lock
        </Toggle>
      </DemoStack>
    );
  },
};
