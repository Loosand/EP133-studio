import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { DemoSection } from "./_doc-helpers";

const meta = {
  title: "Components/Tabs",
  component: Tabs,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Tabbed navigation with animated sliding `TabsIndicator` pill, `pill`, and hairline `underline` styles (`ink` or `orange` active indicator).",
      },
    },
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Tabs defaultValue="beat" className="w-[420px] max-w-full gap-3">
      <TabsList variant="indicator" className="self-start">
        <TabsIndicator />
        <TabsTab value="beat">Beat</TabsTab>
        <TabsTab value="sounds">Sounds</TabsTab>
        <TabsTab value="song">Song</TabsTab>
        <TabsTab value="device">Device</TabsTab>
      </TabsList>
      <TabsPanel
        value="beat"
        className="rounded-[6px] border border-te-ink/12 bg-paper p-4 text-xs text-te-ink-2"
      >
        16-step pattern sequencer, real-time pad feedback, and bar quantize controls.
      </TabsPanel>
      <TabsPanel
        value="sounds"
        className="rounded-[6px] border border-te-ink/12 bg-paper p-4 text-xs text-te-ink-2"
      >
        Per-pad ADSR envelope faders, filter cutoff/resonance, and WAV sample manager.
      </TabsPanel>
      <TabsPanel
        value="song"
        className="rounded-[6px] border border-te-ink/12 bg-paper p-4 text-xs text-te-ink-2"
      >
        Scene chain arranger for live sets and stem/MIDI export.
      </TabsPanel>
      <TabsPanel
        value="device"
        className="rounded-[6px] border border-te-ink/12 bg-paper p-4 text-xs text-te-ink-2"
      >
        WebMIDI connection diagnostics, firmware identity, and 128 MB storage backup.
      </TabsPanel>
    </Tabs>
  ),
};

export const Variants: Story = {
  render: () => (
    <div className="flex w-[420px] max-w-full flex-col gap-6">
      <DemoSection title="Pill Variant">
        <Tabs defaultValue="grid" className="gap-2">
          <TabsList variant="pill" className="self-start">
            <TabsTab value="grid">Grid</TabsTab>
            <TabsTab value="score">Score</TabsTab>
            <TabsTab value="piano">Piano</TabsTab>
          </TabsList>
        </Tabs>
      </DemoSection>

      <DemoSection title="Underline Variant (TE Orange Accent)">
        <Tabs defaultValue="samples" className="gap-2">
          <TabsList variant="underline" className="border-b border-te-ink/12">
            <TabsTab value="samples" accent="orange">
              Samples (142)
            </TabsTab>
            <TabsTab value="kits" accent="orange">
              Kits (8)
            </TabsTab>
            <TabsTab value="packs" accent="orange">
              Packs
            </TabsTab>
          </TabsList>
        </Tabs>
      </DemoSection>
    </div>
  ),
};
