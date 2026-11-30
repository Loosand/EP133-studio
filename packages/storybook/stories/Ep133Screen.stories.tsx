import { Ep133Screen, type Ep133ScreenHandle } from "@ep133/hardware/screen";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef } from "react";

function ScreenPreview({ playing = false }: { playing?: boolean }) {
  const screen = useRef<Ep133ScreenHandle>(null);

  useEffect(() => {
    screen.current?.setDisplay(playing ? "2.3.4" : "P.01");
    screen.current?.setStatusText(playing ? "A7 · vel 108" : "");
    screen.current?.setGroupLevels(
      playing ? { A: 0.85, B: 0.52, C: 0.26, D: 0.12 } : { A: 0, B: 0, C: 0, D: 0 },
    );
  }, [playing]);

  return (
    <div style={{ width: 440, maxWidth: "100%" }}>
      <div className="w-full [container-type:inline-size]">
        <Ep133Screen
          ref={screen}
          activeGroup="A"
          playing={playing}
          loop={playing}
          connected={playing}
          browserSound={!playing}
          activeMode="main"
          bpmActive={playing}
          swingActive={playing}
          faderActive={false}
          dialXActive={false}
          dialYActive={false}
        />
      </div>
    </div>
  );
}

const meta = {
  title: "EP-133/Display",
  component: ScreenPreview,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "1:1 vector segment LCD (`Ep133Screen`) driven via `cqw` units inside a container-query wrapper.",
      },
    },
  },
} satisfies Meta<typeof ScreenPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {};

export const Playing: Story = { args: { playing: true } };
