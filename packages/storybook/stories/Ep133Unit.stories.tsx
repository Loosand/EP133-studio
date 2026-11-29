import { padToNote } from "@ep133/core/device";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Ep133Unit } from "../../../apps/studio/src/components/beat/Ep133Unit";
import { useEditorStore } from "../../../apps/studio/src/stores/editor-store";
import { realtimeBus } from "../../../apps/studio/src/stores/realtime-bus";
import { useStudioStore } from "../../../apps/studio/src/stores/studio-store";

const ignore = () => {};
const ignoreCommand = async () => {};

const meta = {
  title: "EP-133/Panel",
  args: { width: 440 },
  argTypes: { width: { control: { type: "range", min: 280, max: 440, step: 1 } } },
  beforeEach: () => {
    const { browserSound, setView, playWhat, stopPlayback } = useStudioStore.getState();
    const { editModel, savePattern, recordPadHit, stepTempo } = useEditorStore.getState();
    useStudioStore.setState({
      browserSound: true,
      setView: ignore,
      playWhat: ignoreCommand,
      stopPlayback: ignoreCommand,
    });
    useEditorStore.setState({
      editModel: ignore,
      savePattern: ignoreCommand,
      recordPadHit: ignore,
      stepTempo: ignore,
    });
    return () => {
      useStudioStore.setState({ browserSound, setView, playWhat, stopPlayback });
      useEditorStore.setState({ editModel, savePattern, recordPadHit, stepTempo });
    };
  },
  render: ({ width }) => (
    <div style={{ width, maxWidth: "100%", marginInline: "auto" }}>
      <Ep133Unit showWorkbenchControls={false} />
    </div>
  ),
} satisfies Meta<{ width: number }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Compact: Story = {
  args: { width: 320 },
};

export const ShiftAndRecord: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Shift modifier" }));
    await userEvent.click(canvas.getByRole("button", { name: "Record step arm" }));
  },
};

export const PadFeedback: Story = {
  play: async ({ canvas }) => {
    await canvas.findByRole("button", { name: /^Pad A7,/ });
    const event = { on: true, time: Date.now() / 1000, channel: 1, velocity: 110 };
    realtimeBus.emitNote({ type: "note", ...event, note: padToNote("A7") });
    realtimeBus.emitDeviceNote({ type: "device_note", ...event, note: padToNote("A8") });
  },
};
