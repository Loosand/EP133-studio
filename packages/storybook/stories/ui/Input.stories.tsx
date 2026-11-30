import { Field, FieldDescription, FieldError, FieldLabel, Input, Textarea } from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import { DarkSurface, DemoSection } from "./_doc-helpers";

const meta = {
  title: "Components/Input",
  component: Input,
  tags: ["autodocs"],
  args: {
    placeholder: "Pattern 01 — Dub Kick",
    variant: "default",
    disabled: false,
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "subtle", "compact", "oled"],
    },
    disabled: { control: "boolean" },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Single-line `Input` and multi-line `Textarea` primitives with standard, subtle, compact tabular-numeral, OLED display, and lined notation sheet variants.",
      },
    },
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Variants: Story = {
  render: () => (
    <div className="flex w-[360px] max-w-full flex-col gap-5">
      <DemoSection title="Standard Variants">
        <div className="flex flex-col gap-2.5">
          <Input variant="default" defaultValue="Kick 808 Sub" aria-label="Default input" />
          <Input variant="subtle" defaultValue="Scene A — Intro" aria-label="Subtle input" />
          <Input variant="compact" defaultValue="120.0" className="w-24" aria-label="Compact input" />
        </div>
      </DemoSection>
      <DemoSection title="OLED Display Input">
        <DarkSurface className="justify-between w-full">
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/60">BPM</span>
          <Input variant="oled" defaultValue="118.5" aria-label="OLED numeric input" />
        </DarkSurface>
      </DemoSection>
    </div>
  ),
};

export const TextareaVariants: Story = {
  render: () => (
    <div className="flex w-[420px] max-w-full flex-col gap-5">
      <DemoSection title="Default Textarea">
        <Textarea
          rows={3}
          defaultValue={"Bar 1-4: Kick + rimshot pocket\nBar 5-8: Open hat lift + dub delay throw"}
          aria-label="Pattern notes"
        />
      </DemoSection>
      <DemoSection title="Notation Sheet Variant">
        <Textarea
          variant="notation"
          className="min-h-[110px]"
          defaultValue={"A7  x . . .  x . . .  x . . .  x . . .\nA8  . . . .  x . . .  . . . .  x . x ."}
          aria-label="Step notation sheet"
        />
      </DemoSection>
    </div>
  ),
};

export const FormExample: Story = {
  render: () => {
    const titleId = useId();
    const slotId = useId();
    const invalidId = useId();
    const [name, setName] = useState("P04 — Warm Dub Chord");
    return (
      <div className="flex w-[320px] max-w-full flex-col gap-4">
        <Field>
          <FieldLabel htmlFor={titleId} required>
            Pattern Title
          </FieldLabel>
          <Input id={titleId} value={name} onChange={(e) => setName(e.target.value)} />
          <FieldDescription>Displayed in the Studio pattern switcher and JSON backup.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor={invalidId}>Target Sample Slot</FieldLabel>
          <Input id={invalidId} aria-invalid defaultValue="Slot 1024" />
          <FieldError>Sample slot must stay between 001 and 999.</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={slotId}>Hardware Slot (Locked)</FieldLabel>
          <Input id={slotId} defaultValue="Bank B · Pad 05" disabled />
        </Field>
      </div>
    );
  },
};
