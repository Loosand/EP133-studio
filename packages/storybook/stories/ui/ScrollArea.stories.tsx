import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";

const SAMPLE_SLOTS = [
  { id: "001", name: "KICK_808_SUB.wav", size: "142 KB" },
  { id: "002", name: "SNARE_TAPE_HIT.wav", size: "96 KB" },
  { id: "003", name: "RIM_WOOD_DRY.wav", size: "48 KB" },
  { id: "004", name: "HAT_CLOSED_CRISP.wav", size: "62 KB" },
  { id: "005", name: "HAT_OPEN_SIZZLE.wav", size: "184 KB" },
  { id: "006", name: "CLAP_VINYL_MOD.wav", size: "110 KB" },
  { id: "007", name: "BASS_SH101_C2.wav", size: "228 KB" },
  { id: "008", name: "CHORD_JUNO_MIN9.wav", size: "390 KB" },
  { id: "009", name: "DUB_STAB_DELAY.wav", size: "312 KB" },
  { id: "010", name: "PERC_SHAKER_16.wav", size: "74 KB" },
  { id: "011", name: "TOM_ANALOG_LOW.wav", size: "120 KB" },
  { id: "012", name: "VOX_CHOP_REVERB.wav", size: "264 KB" },
];

const meta = {
  title: "Components/Scroll Area",
  component: ScrollArea,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Custom-styled viewport and overlay scrollbar (`ScrollArea`, `ScrollAreaViewport`, `ScrollAreaScrollbar`, `ScrollAreaThumb`) for long slot and pattern lists.",
      },
    },
  },
} satisfies Meta<typeof ScrollArea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <ScrollArea className="h-56 w-[340px] max-w-full rounded-[6px] border border-te-ink/15 bg-paper">
      <ScrollAreaViewport>
        <ScrollAreaContent className="divide-y divide-te-ink/8">
          {SAMPLE_SLOTS.map((slot) => (
            <div key={slot.id} className="flex items-center justify-between px-3 py-2 font-mono text-[11px]">
              <div className="flex items-center gap-2.5">
                <span className="font-num text-[10px] font-bold text-te-muted">{slot.id}</span>
                <span className="text-te-ink">{slot.name}</span>
              </div>
              <span className="font-num text-[10px] text-te-muted">{slot.size}</span>
            </div>
          ))}
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar orientation="vertical">
        <ScrollAreaThumb />
      </ScrollAreaScrollbar>
      <ScrollAreaCorner />
    </ScrollArea>
  ),
};
