import {
  Button,
  Card,
  Checkbox,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
  SelectField,
  Switch,
  Toggle,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";

const SAMPLE_QUANTIZE = [
  { value: "16", label: "1/16 Grid" },
  { value: "8t", label: "1/8 Triplet" },
  { value: "32", label: "1/32 Fill" },
];

function ControlNormsShowcase() {
  const baseId = useId();
  const [bpm, setBpm] = useState(120);
  const [quantize, setQuantize] = useState("16");
  const [patternName, setPatternName] = useState("P01 · Dub Pocket");

  return (
    <div className="mx-auto flex w-full max-w-[940px] flex-col gap-10">
      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-bold tracking-tight text-te-ink">4-Tier Industrial Radius Scale</h3>
          <p className="text-xs text-te-muted">
            Concentric corner hierarchy from 2px hardware tracks up to 8px surface cards and modal dialogs.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          {[
            { name: "rounded-xs", px: "2px", cls: "rounded-xs", role: "Badges, meters, fader tracks" },
            { name: "rounded-sm", px: "4px", cls: "rounded-sm", role: "Checkboxes, nested tabs, items" },
            { name: "rounded-md", px: "6px", cls: "rounded-md", role: "Buttons, inputs, selects, tracks" },
            { name: "rounded-lg", px: "8px", cls: "rounded-lg", role: "Cards, panels, dialogs, menus" },
          ].map((item) => (
            <Card key={item.name} className="flex flex-col gap-2.5 p-3.5 shadow-none">
              <div className={`h-12 w-full border border-line-strong bg-paper-2 ${item.cls}`} />
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-xs font-bold text-te-ink">{item.name}</span>
                <span className="font-mono text-[10.5px] text-te-orange font-semibold">{item.px}</span>
              </div>
              <span className="text-[11px] text-te-muted">{item.role}</span>
            </Card>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-bold tracking-tight text-te-ink">3-Tier Border Hierarchy</h3>
          <p className="text-xs text-te-muted">
            Unified ink opacity steps replacing ad-hoc hairline alpha values across surfaces and inputs.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              token: "border-line-subtle",
              alpha: "10% ink",
              cls: "border-line-subtle",
              usage: "Dividers, tracks, table rows",
            },
            {
              token: "border-line",
              alpha: "16% ink",
              cls: "border-line",
              usage: "Default inputs, buttons, cards",
            },
            {
              token: "border-line-strong",
              alpha: "30% ink",
              cls: "border-line-strong",
              usage: "Hover, outline, checkboxes, alert",
            },
          ].map((item) => (
            <div key={item.token} className={`rounded-md border-2 bg-paper p-3.5 ${item.cls}`}>
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-xs font-bold text-te-ink">{item.token}</span>
                <span className="font-mono text-[10px] text-te-muted">{item.alpha}</span>
              </div>
              <p className="mt-1 text-[11px] text-te-ink-2">{item.usage}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-bold tracking-tight text-te-ink">
            28px (`h-7`) Baseline Alignment Row
          </h3>
          <p className="text-xs text-te-muted">
            Every default inline toolbar and form control aligns cleanly to an exact 28px horizontal baseline.
          </p>
        </div>
        <Card className="p-4 shadow-none">
          <div className="flex flex-wrap items-center gap-2 border-y border-dashed border-te-orange/35 py-2">
            <Input
              aria-label="Baseline pattern name"
              value={patternName}
              onChange={(e) => setPatternName(e.target.value)}
              className="w-40"
            />
            <SelectField
              aria-label="Baseline quantize"
              items={SAMPLE_QUANTIZE}
              value={quantize}
              onValueChange={setQuantize}
            />
            <NumberInput
              value={bpm}
              onValueChange={(v) => v !== null && setBpm(v)}
              min={40}
              max={240}
              aria-label="Baseline tempo"
            >
              <NumberInputGroup>
                <NumberInputDecrement />
                <NumberInputControl />
                <NumberInputIncrement />
              </NumberInputGroup>
            </NumberInput>
            <Toggle variant="hardware" defaultPressed>
              Loop
            </Toggle>
            <Button variant="primary">Commit</Button>
            <Button variant="default">Cancel</Button>
          </div>
          <p className="mt-2 font-mono text-[10.5px] text-te-muted">
            Dashed guides mark the exact 28px (`h-7`) row envelope across Input, SelectField, NumberInput,
            Toggle, and Button.
          </p>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-bold tracking-tight text-te-ink">State &amp; Validation Matrix</h3>
          <p className="text-xs text-te-muted">
            Consistent focus-visible TE orange ring, `aria-invalid` validation highlight, and 45% opacity
            disabled states.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="p-4 shadow-none">
            <Field>
              <FieldLabel htmlFor={`${baseId}-valid`} required>
                Default &amp; Focus
              </FieldLabel>
              <Input id={`${baseId}-valid`} defaultValue="KICK_808_WARM" />
              <FieldDescription>Tab into input to verify uniform 2px TE orange ring.</FieldDescription>
            </Field>
          </Card>

          <Card className="p-4 shadow-none">
            <Field>
              <FieldLabel htmlFor={`${baseId}-invalid`} required>
                Invalid (`aria-invalid`)
              </FieldLabel>
              <Input id={`${baseId}-invalid`} aria-invalid defaultValue="Slot 1024" />
              <FieldError>Slot index must stay within 001–999.</FieldError>
            </Field>
          </Card>

          <Card className="p-4 shadow-none">
            <Field>
              <FieldLabel htmlFor={`${baseId}-disabled`}>Disabled (45% Ink)</FieldLabel>
              <Input id={`${baseId}-disabled`} defaultValue="Factory Read-Only" disabled />
              <div className="mt-1 flex items-center gap-3">
                <Checkbox aria-label="Disabled checkbox" defaultChecked disabled />
                <Switch aria-label="Disabled switch" defaultChecked disabled />
                <Button variant="destructive" size="xs" disabled>
                  Erase
                </Button>
              </div>
            </Field>
          </Card>
        </div>
      </section>
    </div>
  );
}

const meta = {
  title: "Overview/Control Norms",
  component: ControlNormsShowcase,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Engineering baseline specification for `@ep133/ui`: 4-tier radius scale, 3-tier borders, 28px control alignment, focus rings, and validation states.",
      },
    },
  },
} satisfies Meta<typeof ControlNormsShowcase>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Baseline: Story = {};
