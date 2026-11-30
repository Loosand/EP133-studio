import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CopyIcon, PlayIcon, RepeatIcon, SquareIcon, Trash2Icon } from "lucide-react";

const meta = {
  title: "Components/Toolbar",
  component: Toolbar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Keyboard-navigable horizontal action toolbar (`@ui-sdk/react/toolbar`) grouping transport and edit actions with hairline dividers.",
      },
    },
  },
} satisfies Meta<typeof Toolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Toolbar aria-label="Pattern actions">
      <ToolbarGroup>
        <ToolbarButton className="border-te-orange/60 bg-te-orange font-bold text-te-ink">
          <PlayIcon className="size-3" aria-hidden="true" />
          Play
        </ToolbarButton>
        <ToolbarButton>
          <SquareIcon className="size-3" aria-hidden="true" />
          Stop
        </ToolbarButton>
        <ToolbarButton>
          <RepeatIcon className="size-3" aria-hidden="true" />
          Loop
        </ToolbarButton>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup>
        <ToolbarButton>
          <CopyIcon className="size-3" aria-hidden="true" />
          Duplicate
        </ToolbarButton>
        <ToolbarButton>
          <Trash2Icon className="size-3 text-te-red" aria-hidden="true" />
          Clear
        </ToolbarButton>
      </ToolbarGroup>
    </Toolbar>
  ),
};
