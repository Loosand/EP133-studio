import { Button } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { PlayIcon, PlusIcon, SaveIcon, SlidersHorizontalIcon, SquareIcon } from "lucide-react";
import { DarkSurface, DemoCaption, DemoSection, DemoStack } from "./_doc-helpers";

const meta = {
  title: "Components/Button",
  component: Button,
  tags: ["autodocs"],
  args: {
    children: "Save Pattern",
    variant: "default",
    size: "sm",
    disabled: false,
  },
  argTypes: {
    variant: {
      control: "select",
      options: [
        "default",
        "primary",
        "dark",
        "destructive",
        "outline",
        "tactile",
        "subtle",
        "ghost",
        "ghost-dark",
      ],
    },
    size: {
      control: "select",
      options: ["xs", "sm", "default", "lg", "icon-sm", "icon"],
    },
    disabled: { control: "boolean" },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Industrial tactile button built over `@ui-sdk/react/button`. Supports standard, TE orange signal, dark ink, keycap `tactile`, and dark-surface ghost variants.",
      },
    },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      <DemoSection title="Light Paper Surface">
        <DemoStack>
          <Button variant="default">Default</Button>
          <Button variant="primary">Primary</Button>
          <Button variant="dark">Dark</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="tactile">Tactile</Button>
          <Button variant="subtle">Subtle</Button>
          <Button variant="ghost">Ghost</Button>
        </DemoStack>
      </DemoSection>
      <DemoSection title="OLED / Dark Surface">
        <DarkSurface>
          <Button variant="ghost-dark">Ghost Dark</Button>
          <Button variant="primary">Commit</Button>
        </DarkSurface>
      </DemoSection>
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <DemoStack>
      <div className="flex flex-col items-center gap-1">
        <Button size="xs">Extra Small</Button>
        <DemoCaption>xs</DemoCaption>
      </div>
      <div className="flex flex-col items-center gap-1">
        <Button size="sm">Small</Button>
        <DemoCaption>sm</DemoCaption>
      </div>
      <div className="flex flex-col items-center gap-1">
        <Button size="default">Default</Button>
        <DemoCaption>default</DemoCaption>
      </div>
      <div className="flex flex-col items-center gap-1">
        <Button size="lg">Large</Button>
        <DemoCaption>lg</DemoCaption>
      </div>
      <div className="flex flex-col items-center gap-1">
        <Button size="icon-sm" aria-label="Adjust parameters">
          <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
        </Button>
        <DemoCaption>icon-sm</DemoCaption>
      </div>
      <div className="flex flex-col items-center gap-1">
        <Button size="icon" variant="primary" aria-label="Add step">
          <PlusIcon className="size-4" aria-hidden="true" />
        </Button>
        <DemoCaption>icon</DemoCaption>
      </div>
    </DemoStack>
  ),
};

export const States: Story = {
  render: () => (
    <DemoStack>
      <Button variant="primary">
        <PlayIcon className="size-3" aria-hidden="true" />
        Play Pattern
      </Button>
      <Button variant="dark">
        <SquareIcon className="size-3" aria-hidden="true" />
        Stop
      </Button>
      <Button variant="tactile">
        <SaveIcon className="size-3" aria-hidden="true" />
        Write Bank
      </Button>
      <Button variant="default" disabled>
        Disabled
      </Button>
      <Button variant="primary" disabled>
        Disabled Primary
      </Button>
    </DemoStack>
  ),
};
