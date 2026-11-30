import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Meter",
  component: Meter,
  tags: ["autodocs"],
  args: {
    value: 64,
    min: 0,
    max: 128,
  },
  argTypes: {
    value: { control: { type: "range", min: 0, max: 128, step: 1 } },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Accessible linear gauge (`role='meter'`) for 128 MB hardware sample memory, output level, and bank slot usage.",
      },
    },
  },
} satisfies Meta<typeof Meter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Meter value={args.value} min={args.min} max={args.max} className="w-72">
      <div className="flex items-baseline justify-between">
        <MeterLabel>Sample Memory</MeterLabel>
        <MeterValue>{`${args.value} / ${args.max} MB`}</MeterValue>
      </div>
      <MeterTrack>
        <MeterIndicator accent="orange" />
      </MeterTrack>
    </Meter>
  ),
};

export const MemoryUsage: Story = {
  render: () => (
    <div className="flex w-80 max-w-full flex-col gap-4">
      <Meter value={28} min={0} max={128}>
        <div className="flex items-baseline justify-between">
          <MeterLabel>Kit A — Light Load</MeterLabel>
          <MeterValue>28 MB</MeterValue>
        </div>
        <MeterTrack>
          <MeterIndicator accent="good" />
        </MeterTrack>
      </Meter>

      <Meter value={84} min={0} max={128}>
        <div className="flex items-baseline justify-between">
          <MeterLabel>Kit B — Studio Session</MeterLabel>
          <MeterValue>84 MB</MeterValue>
        </div>
        <MeterTrack>
          <MeterIndicator accent="ink" />
        </MeterTrack>
      </Meter>

      <Meter value={118} min={0} max={128}>
        <div className="flex items-baseline justify-between">
          <MeterLabel>Kit C — Near Limit</MeterLabel>
          <MeterValue>118 / 128 MB</MeterValue>
        </div>
        <MeterTrack>
          <MeterIndicator accent="orange" />
        </MeterTrack>
      </Meter>
    </div>
  ),
};
