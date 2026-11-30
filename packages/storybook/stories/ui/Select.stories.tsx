import {
  type FieldGroup,
  type FieldOption,
  Select,
  SelectContent,
  SelectField,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

const RESOLUTION_OPTIONS: FieldOption[] = [
  { value: "16", label: "1/16 Note Grid" },
  { value: "8t", label: "1/8 Triplet" },
  { value: "32", label: "1/32 Fill Grid" },
  { value: "free", label: "Free (Unquantized)" },
];

const KIT_GROUPS: (FieldOption | FieldGroup)[] = [
  {
    type: "group",
    label: "Factory Banks",
    items: [
      { value: "drums-dub", label: "001 · Dub Percussion" },
      { value: "drums-boom", label: "014 · Crispy Boom Bap" },
      { value: "bass-mono", label: "042 · Warm Sub Bass" },
    ],
  },
  {
    type: "group",
    label: "User Slots",
    items: [
      { value: "user-01", label: "901 · Field Tape Loops" },
      { value: "user-02", label: "902 · Locked Slot", disabled: true },
    ],
  },
];

const meta = {
  title: "Components/Select",
  component: SelectField,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible dropdown select available both as a compact declarative `SelectField` wrapper (flat or grouped items) and composable `Select` / `SelectTrigger` / `SelectContent` / `SelectItem` parts.",
      },
    },
  },
} satisfies Meta<typeof SelectField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    items: RESOLUTION_OPTIONS,
    value: "16",
    onValueChange: () => {},
  },
  render: () => {
    const [value, setValue] = useState("16");
    return (
      <div className="flex items-center gap-3">
        <span className="font-mono text-[11px] text-te-ink-2">Quantize</span>
        <SelectField
          aria-label="Quantize resolution"
          items={RESOLUTION_OPTIONS}
          value={value}
          onValueChange={setValue}
        />
      </div>
    );
  },
};

export const Grouped: Story = {
  args: {
    items: KIT_GROUPS,
    value: "drums-dub",
    onValueChange: () => {},
  },
  render: () => {
    const [kit, setKit] = useState("drums-dub");
    return (
      <div className="flex flex-col gap-1.5">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-te-muted">
          Sound Preset
        </span>
        <SelectField aria-label="Sound preset" items={KIT_GROUPS} value={kit} onValueChange={setKit} />
      </div>
    );
  },
};

export const Composable: Story = {
  args: {
    items: RESOLUTION_OPTIONS,
    value: "16",
    onValueChange: () => {},
  },
  render: () => {
    const [group, setGroup] = useState<string | null>("A");
    return (
      <Select value={group} onValueChange={setGroup}>
        <SelectTrigger aria-label="Active group" className="w-40">
          <SelectValue placeholder="Choose group" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="A">Group A · Drums</SelectItem>
          <SelectItem value="B">Group B · Bass</SelectItem>
          <SelectItem value="C">Group C · Keys</SelectItem>
          <SelectItem value="D">Group D · FX</SelectItem>
        </SelectContent>
      </Select>
    );
  },
};
