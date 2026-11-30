import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChevronDownIcon } from "lucide-react";

const meta = {
  title: "Components/Collapsible",
  component: Collapsible,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Expandable disclosure container for secondary hardware telemetry and diagnostic panels.",
      },
    },
  },
} satisfies Meta<typeof Collapsible>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Collapsible className="w-[340px] max-w-full rounded-[6px] border border-te-ink/15 bg-paper">
      <CollapsibleTrigger className="group flex w-full items-center justify-between px-3.5 py-2.5">
        <span>MIDI SysEx Telemetry</span>
        <ChevronDownIcon
          className="size-3.5 text-te-muted transition-transform duration-150 -rotate-90 group-data-[open]:rotate-0"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel className="border-t border-te-ink/10 px-3.5 py-2.5 font-mono text-[11px] text-te-ink-2">
        Port: Teenage Engineering EP-133 · Firmware v1.3.2 · Latency 1.8 ms
      </CollapsiblePanel>
    </Collapsible>
  ),
};

export const DefaultOpen: Story = {
  render: () => (
    <Collapsible defaultOpen className="w-[340px] max-w-full rounded-[6px] border border-te-ink/15 bg-paper">
      <CollapsibleTrigger className="group flex w-full items-center justify-between px-3.5 py-2.5">
        <span>Bank Memory Allocation</span>
        <ChevronDownIcon
          className="size-3.5 text-te-muted transition-transform duration-150 -rotate-90 group-data-[open]:rotate-0"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel className="border-t border-te-ink/10 px-3.5 py-2.5 font-mono text-[11px] text-te-ink-2">
        Drums 38.4 MB · Bass 19.2 MB · Melodic 26.1 MB · Free 44.3 MB
      </CollapsiblePanel>
    </Collapsible>
  ),
};
