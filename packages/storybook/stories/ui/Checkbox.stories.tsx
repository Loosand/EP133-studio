import { Checkbox } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import { DemoStack } from "./_doc-helpers";

const meta = {
  title: "Components/Checkbox",
  component: Checkbox,
  tags: ["autodocs"],
  args: {
    defaultChecked: false,
    disabled: false,
  },
  argTypes: {
    defaultChecked: { control: "boolean" },
    disabled: { control: "boolean" },
  },
  parameters: {
    docs: {
      description: {
        component: "Compact square checkbox with TE safety-orange checked fill and high-contrast checkmark.",
      },
    },
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => {
    const id = useId();
    return (
      <div className="inline-flex items-center gap-2 font-mono text-xs text-te-ink select-none">
        <Checkbox id={id} {...args} />
        <label htmlFor={id} className="cursor-pointer">
          Quantize recorded notes to 1/16 grid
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
          <Checkbox id={`${base}-unchecked`} />
          <label htmlFor={`${base}-unchecked`} className="cursor-pointer">
            Unchecked
          </label>
        </div>
        <div className="inline-flex items-center gap-2 font-mono text-xs text-te-ink">
          <Checkbox id={`${base}-checked`} defaultChecked />
          <label htmlFor={`${base}-checked`} className="cursor-pointer">
            Checked
          </label>
        </div>
        <div className="inline-flex items-center gap-2 font-mono text-xs text-te-muted">
          <Checkbox id={`${base}-disabled`} disabled />
          <label htmlFor={`${base}-disabled`}>Disabled</label>
        </div>
        <div className="inline-flex items-center gap-2 font-mono text-xs text-te-muted">
          <Checkbox id={`${base}-disabled-checked`} defaultChecked disabled />
          <label htmlFor={`${base}-disabled-checked`}>Disabled Checked</label>
        </div>
      </DemoStack>
    );
  },
};

export const ChecklistExample: Story = {
  render: () => {
    const base = useId();
    const [items, setItems] = useState([
      { id: "loop", label: "Auto-loop 4 bars", checked: true },
      { id: "metronome", label: "Pre-count 1 bar before record", checked: true },
      { id: "midi-thru", label: "Mirror incoming MIDI to USB out", checked: false },
    ]);
    return (
      <div className="flex w-[320px] max-w-full flex-col gap-2.5 rounded-[6px] border border-te-ink/12 bg-paper p-3.5">
        {items.map((item) => {
          const inputId = `${base}-${item.id}`;
          return (
            <div
              key={item.id}
              className="flex items-center gap-2.5 font-mono text-[11px] text-te-ink select-none"
            >
              <Checkbox
                id={inputId}
                checked={item.checked}
                onCheckedChange={(checked) =>
                  setItems((prev) =>
                    prev.map((x) => (x.id === item.id ? { ...x, checked: checked === true } : x)),
                  )
                }
              />
              <label htmlFor={inputId} className="cursor-pointer">
                {item.label}
              </label>
            </div>
          );
        })}
      </div>
    );
  },
};
