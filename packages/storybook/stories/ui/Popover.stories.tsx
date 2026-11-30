import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
  Switch,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";

const meta = {
  title: "Components/Popover",
  component: Popover,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Anchored floating popover for compact settings cards, transport status breakdowns, and quick pad utilities.",
      },
    },
  },
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => {
    const [clockOut, setClockOut] = useState(true);
    const [transport, setTransport] = useState(true);
    const clockId = useId();
    const transportId = useId();
    return (
      <Popover>
        <PopoverTrigger>Sync Options</PopoverTrigger>
        <PopoverContent>
          <div className="flex items-center justify-between gap-2">
            <PopoverTitle>Clock &amp; MIDI Sync</PopoverTitle>
            <PopoverClose>Done</PopoverClose>
          </div>
          <PopoverDescription className="mt-1">
            Configure clock pulses and transport messages sent over USB WebMIDI.
          </PopoverDescription>
          <div className="mt-3 flex flex-col gap-2 border-t border-te-ink/10 pt-2.5">
            <div className="flex items-center justify-between font-mono text-[11px] text-te-ink">
              <label htmlFor={clockId} className="cursor-pointer">
                MIDI Clock Out
              </label>
              <Switch id={clockId} checked={clockOut} onCheckedChange={setClockOut} />
            </div>
            <div className="flex items-center justify-between font-mono text-[11px] text-te-ink">
              <label htmlFor={transportId} className="cursor-pointer">
                Start / Stop Sync
              </label>
              <Switch id={transportId} checked={transport} onCheckedChange={setTransport} />
            </div>
          </div>
        </PopoverContent>
      </Popover>
    );
  },
};
