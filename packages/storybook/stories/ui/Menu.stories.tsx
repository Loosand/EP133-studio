import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChevronDownIcon, CopyIcon, DownloadIcon, Trash2Icon, Wand2Icon } from "lucide-react";
import { useState } from "react";

const meta = {
  title: "Components/Menu",
  component: Menu,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Keyboard-navigable dropdown menu with grouped items, separators, shortcut labels, and disabled action states.",
      },
    },
  },
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => {
    const [lastAction, setLastAction] = useState("None");
    return (
      <div className="flex flex-col items-center gap-3">
        <Menu>
          <MenuTrigger>
            Pattern Menu
            <ChevronDownIcon className="size-3.5 text-te-muted" aria-hidden="true" />
          </MenuTrigger>
          <MenuContent>
            <MenuGroup>
              <MenuGroupLabel>Sequencer</MenuGroupLabel>
              <MenuItem onClick={() => setLastAction("Duplicate Bar")}>
                <span className="inline-flex items-center gap-2">
                  <CopyIcon className="size-3.5 text-te-muted" aria-hidden="true" />
                  Duplicate Bar
                </span>
                <span className="text-[10px] text-te-muted">⌘D</span>
              </MenuItem>
              <MenuItem onClick={() => setLastAction("Humanize Timing")}>
                <span className="inline-flex items-center gap-2">
                  <Wand2Icon className="size-3.5 text-te-muted" aria-hidden="true" />
                  Humanize Timing
                </span>
              </MenuItem>
            </MenuGroup>
            <MenuSeparator />
            <MenuGroup>
              <MenuGroupLabel>Export</MenuGroupLabel>
              <MenuItem onClick={() => setLastAction("Export MIDI")}>
                <span className="inline-flex items-center gap-2">
                  <DownloadIcon className="size-3.5 text-te-muted" aria-hidden="true" />
                  Export Standard MIDI
                </span>
              </MenuItem>
              <MenuItem disabled onClick={() => setLastAction("Clear Steps")}>
                <span className="inline-flex items-center gap-2 text-te-red">
                  <Trash2Icon className="size-3.5" aria-hidden="true" />
                  Clear All Steps (Locked)
                </span>
              </MenuItem>
            </MenuGroup>
          </MenuContent>
        </Menu>
        <span className="font-mono text-[11px] text-te-muted">Last action: {lastAction}</span>
      </div>
    );
  },
};
