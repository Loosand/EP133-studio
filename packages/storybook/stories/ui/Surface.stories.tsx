import { Card, Panel, Separator } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Surface",
  component: Card,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Structural elevation containers (`Card` and `Panel`) paired with horizontal and vertical `Separator` rules.",
      },
    },
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CardAndPanel: Story = {
  render: () => (
    <div className="flex w-[440px] max-w-full flex-col gap-5">
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-te-ink">
            Card Surface
          </span>
          <span className="font-mono text-[11px] text-te-muted">--shadow-te</span>
        </div>
        <Separator className="my-3" />
        <p className="text-xs leading-relaxed text-te-ink-2">
          Top-level studio module container with warm matte paper background and crisp 1px top highlight.
        </p>
      </Card>

      <Panel className="p-4">
        <div className="flex items-center gap-3 font-mono text-xs text-te-ink">
          <span className="font-bold">Panel Surface</span>
          <Separator orientation="vertical" />
          <span className="text-te-ink-2">48 kHz · 16-bit PCM</span>
          <Separator orientation="vertical" />
          <span className="text-te-orange font-bold">SYNC ON</span>
        </div>
      </Panel>
    </div>
  ),
};
