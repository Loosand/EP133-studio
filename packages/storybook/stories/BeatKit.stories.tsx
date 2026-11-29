import type { Meta, StoryObj } from "@storybook/react-vite";
import { PatternList } from "../../../apps/studio/src/components/beat/PatternList";
import { StepGrid } from "../../../apps/studio/src/components/beat/StepGrid";
import { TransportControls } from "../../../apps/studio/src/components/shell/TransportControls";
import { ModuleCard } from "../../../apps/studio/src/components/ui/module-card";
import { StudioToastRegion } from "../../../apps/studio/src/components/ui/toast";
import { useEditorStore } from "../../../apps/studio/src/stores/editor-store";
import { useI18n } from "../../../apps/studio/src/stores/i18n-store";
import { type BeatKitPreset, installBeatKit } from "./beat-kit-fixture";

function BeatKit({ width }: { width: number }) {
  const { messages } = useI18n();
  const name = useEditorStore((s) => s.name);

  return (
    <main className="@container mx-auto max-w-full" style={{ width }}>
      <div className="grid gap-3 @min-[960px]:grid-cols-[minmax(0,1fr)_300px]">
        <section
          aria-label={messages.topbar.transportAria}
          className="min-w-0 rounded-[4px] border-[1.5px] border-te-ink bg-te-chassis px-3 py-2 @min-[960px]:col-span-2"
        >
          <TransportControls />
        </section>
        <ModuleCard
          id="editor"
          index=""
          span={3}
          title={messages.modules.editor.title}
          headerRight={
            name ? <span className="truncate font-mono text-[11px] text-te-ink-2">{name}</span> : null
          }
          className="col-span-1 shadow-none"
        >
          <StepGrid />
        </ModuleCard>
        <ModuleCard
          id="patterns"
          index=""
          span={3}
          title={messages.modules.patterns.title}
          className="col-span-1 shadow-none"
        >
          <PatternList />
        </ModuleCard>
      </div>
      <StudioToastRegion />
    </main>
  );
}

const meta = {
  title: "Studio/Beat Kit",
  args: { width: 1120 },
  render: ({ width }) => <BeatKit width={width} />,
} satisfies Meta<{ width: number }>;

export default meta;
type Story = StoryObj<typeof meta>;

const withPreset =
  (preset: BeatKitPreset): Story["beforeEach"] =>
  () =>
    installBeatKit(preset);

export const Ready: Story = { beforeEach: withPreset("loaded") };
export const Playing: Story = { beforeEach: withPreset("playing") };
export const Empty: Story = { beforeEach: withPreset("empty") };
export const Compact: Story = { beforeEach: withPreset("loaded"), args: { width: 390 } };
