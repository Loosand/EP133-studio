import { Resizable, ResizableHandle, ResizablePanel } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Resizable",
  component: Resizable,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Drag-and-keyboard split pane container built on `@ui-sdk/react/resizable` with tactile TE orange hover affordance.",
      },
    },
  },
} satisfies Meta<typeof Resizable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Resizable className="h-48 w-[480px] max-w-full rounded-[8px] border border-te-ink/15 bg-paper shadow-[var(--shadow-te-sm)]">
      <ResizablePanel defaultSize={42} minSize={25} className="flex flex-col justify-between p-4">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-te-ink">
          Pad Bank
        </span>
        <span className="font-mono text-[11px] text-te-muted">Drag center divider or use Arrow keys.</span>
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel
        defaultSize={58}
        minSize={30}
        className="flex flex-col justify-between bg-paper-2/40 p-4"
      >
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-te-ink">
          Waveform Inspector
        </span>
        <span className="font-mono text-[11px] text-te-muted">16-bit mono · Start 0.00s · End 0.84s</span>
      </ResizablePanel>
    </Resizable>
  ),
};
