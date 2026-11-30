import {
  Button,
  formatShortcut,
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { PlayIcon, RepeatIcon, ScissorsIcon } from "lucide-react";
import { DemoStack } from "./_doc-helpers";

const meta = {
  title: "Components/Tooltip",
  component: Tooltip,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Lightweight hover/focus tooltip with optional hardware keycap shortcut pill (`TooltipShortcut` + `formatShortcut`).",
      },
    },
  },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Tooltip>
      <TooltipTrigger render={<Button variant="outline">Trim Loop</Button>} />
      <TooltipContent>
        <TooltipArrow />
        <span>Snap loop end to zero-crossing boundary.</span>
      </TooltipContent>
    </Tooltip>
  ),
};

export const WithShortcut: Story = {
  render: () => (
    <DemoStack>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button variant="primary">
              <PlayIcon className="size-3" aria-hidden="true" />
              Play
            </Button>
          }
        />
        <TooltipContent className="flex items-center gap-2">
          <span>Start / Stop sequencer</span>
          <TooltipShortcut>{formatShortcut("Space")}</TooltipShortcut>
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button variant="default">
              <RepeatIcon className="size-3" aria-hidden="true" />
              Loop Bar
            </Button>
          }
        />
        <TooltipContent className="flex items-center gap-2">
          <span>Toggle loop region</span>
          <TooltipShortcut>{formatShortcut("Mod+L")}</TooltipShortcut>
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button variant="subtle">
              <ScissorsIcon className="size-3" aria-hidden="true" />
              Chop
            </Button>
          }
        />
        <TooltipContent side="bottom" className="flex items-center gap-2">
          <span>Slice transient across pads</span>
          <TooltipShortcut>{formatShortcut("Shift+C")}</TooltipShortcut>
        </TooltipContent>
      </Tooltip>
    </DemoStack>
  ),
};
