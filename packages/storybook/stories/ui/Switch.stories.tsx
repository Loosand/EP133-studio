import { Switch } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import { DemoStack } from "./_doc-helpers";

const meta = {
  title: "Components/Switch",
  component: Switch,
  tags: ["autodocs"],
  args: {
    defaultChecked: true,
    disabled: false,
  },
  argTypes: {
    defaultChecked: { control: "boolean" },
    disabled: { control: "boolean" },
  },
  parameters: {
    docs: {
      description: {
        component: "Binary hardware rocker switch with orange engaged indicator and smooth thumb slide.",
      },
    },
  },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => {
    const id = useId();
    return (
      <div className="inline-flex items-center gap-2.5 font-mono text-xs text-te-ink select-none">
        <Switch id={id} {...args} />
        <label htmlFor={id} className="cursor-pointer">
          Browser Audio Preview
        </label>
      </div>
    );
  },
};

export const States: Story = {
  render: () => {
    const base = useId();
    return (
      <DemoStack className="gap-5">
        <div className="inline-flex items-center gap-2 font-mono text-xs text-te-ink">
          <Switch id={`${base}-off`} defaultChecked={false} />
          <label htmlFor={`${base}-off`} className="cursor-pointer">
            Off
          </label>
        </div>
        <div className="inline-flex items-center gap-2 font-mono text-xs text-te-ink">
          <Switch id={`${base}-on`} defaultChecked />
          <label htmlFor={`${base}-on`} className="cursor-pointer">
            On
          </label>
        </div>
        <div className="inline-flex items-center gap-2 font-mono text-xs text-te-muted">
          <Switch id={`${base}-locked-off`} disabled />
          <label htmlFor={`${base}-locked-off`}>Locked Off</label>
        </div>
        <div className="inline-flex items-center gap-2 font-mono text-xs text-te-muted">
          <Switch id={`${base}-locked-on`} defaultChecked disabled />
          <label htmlFor={`${base}-locked-on`}>Locked On</label>
        </div>
      </DemoStack>
    );
  },
};

export const SettingsList: Story = {
  render: () => {
    const base = useId();
    const [audio, setAudio] = useState(true);
    const [clock, setClock] = useState(false);
    const [velocity, setVelocity] = useState(true);
    return (
      <div className="flex w-[320px] max-w-full flex-col divide-y divide-te-ink/10 rounded-[6px] border border-te-ink/14 bg-paper">
        {[
          {
            id: "audio",
            label: "Browser Sound Engine",
            sub: "Synthesize pads in WebAudio",
            checked: audio,
            onChange: setAudio,
          },
          {
            id: "clock",
            label: "Send MIDI Clock",
            sub: "24 PPQN sync over WebMIDI",
            checked: clock,
            onChange: setClock,
          },
          {
            id: "velocity",
            label: "Fixed Velocity (127)",
            sub: "Ignore pressure sensitivity",
            checked: velocity,
            onChange: setVelocity,
          },
        ].map((row) => {
          const inputId = `${base}-${row.id}`;
          return (
            <div key={row.id} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <label htmlFor={inputId} className="flex cursor-pointer flex-col">
                <span className="font-mono text-[11px] font-bold text-te-ink">{row.label}</span>
                <span className="text-[11px] text-te-muted">{row.sub}</span>
              </label>
              <Switch id={inputId} checked={row.checked} onCheckedChange={row.onChange} />
            </div>
          );
        })}
      </div>
    );
  },
};
