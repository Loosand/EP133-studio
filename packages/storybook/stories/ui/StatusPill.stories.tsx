import { StatusPill } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { DemoStack } from "./_doc-helpers";

const meta = {
  title: "Components/Status Pill",
  component: StatusPill,
  tags: ["autodocs"],
  args: {
    tone: "good",
    label: "EP-133 Connected",
    count: 1,
  },
  argTypes: {
    tone: {
      control: "select",
      options: ["neutral", "good", "warn", "orange", "danger"],
    },
    label: { control: "text" },
    count: { control: "number" },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Compact status indicator badge with semantic dot, optional numeric counter, and optional interactive popover breakdown.",
      },
    },
  },
} satisfies Meta<typeof StatusPill>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AllTones: Story = {
  render: () => (
    <DemoStack>
      <StatusPill tone="neutral" label="Offline" />
      <StatusPill tone="good" label="MIDI Ready" />
      <StatusPill tone="warn" label="Syncing" count={4} />
      <StatusPill tone="orange" label="Recording" />
      <StatusPill tone="danger" label="Buffer Clip" />
    </DemoStack>
  ),
};

export const WithCountAndDetails: Story = {
  render: () => (
    <StatusPill
      tone="orange"
      label="Pending Transfers"
      count={3}
      title="USB MIDI Queue"
      details="Three 16-bit PCM slots (042, 043, 044) are queued for background upload after playback stops."
    />
  ),
};
