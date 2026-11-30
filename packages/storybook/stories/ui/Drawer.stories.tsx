import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Drawer",
  component: Drawer,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Slide-over inspector drawer (`right`, `left`, or `bottom`) used for sample browser banks and MCP relay inspection.",
      },
    },
  },
} satisfies Meta<typeof Drawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Drawer side="right">
      <DrawerTrigger className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-te-ink/18 bg-white px-3 font-mono text-xs font-semibold text-te-ink hover:bg-paper">
        Open Sample Drawer
      </DrawerTrigger>
      <DrawerBackdrop />
      <DrawerContent className="justify-between p-5">
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3 border-b border-te-ink/10 pb-3">
            <div>
              <DrawerTitle>Device Memory Bank</DrawerTitle>
              <DrawerDescription className="mt-1">
                Browse PCM slots 001–999 synced with EP-133 hardware.
              </DrawerDescription>
            </div>
            <DrawerClose>Close</DrawerClose>
          </div>
          <div className="flex flex-col gap-1.5 font-mono text-xs">
            {[
              "001 · KICK_808_WARM.wav",
              "002 · SNARE_CRISP_04.wav",
              "003 · HAT_CLOSED_TIN.wav",
              "004 · DUB_CHORD_MIN7.wav",
            ].map((slot) => (
              <div
                key={slot}
                className="flex items-center justify-between rounded-[4px] border border-te-ink/12 bg-white px-3 py-2 text-te-ink"
              >
                <span>{slot}</span>
                <span className="text-[10px] text-te-muted">46.9 kHz</span>
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-te-ink/10 pt-3 font-mono text-[11px] text-te-muted">
          128 MB total · 44.2 MB free
        </div>
      </DrawerContent>
    </Drawer>
  ),
};
