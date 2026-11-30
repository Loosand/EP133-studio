import { Button } from "@ep133/ui/button";
import { LcdReadout } from "@ep133/ui/lcd-readout";
import { Separator } from "@ep133/ui/separator";
import { Toggle } from "@ep133/ui/toggle";
import { PlayIcon, RepeatIcon, SquareIcon, TargetIcon } from "lucide-react";
import { NowPlayingBar } from "@/components/shell/NowPlayingBar";
import { HoverTip } from "@/components/ui/hover-tip";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { useStudioStore } from "@/stores/studio-store";

export function TransportControls() {
  const { messages } = useI18n();
  const playingMark = useStudioStore((s) => s.playingMark);
  const loop = useStudioStore((s) => s.loop);
  const setLoop = useStudioStore((s) => s.setLoop);
  const focus = useStudioStore((s) => s.focus);
  const setFocus = useStudioStore((s) => s.setFocus);
  const playWhat = useStudioStore((s) => s.playWhat);
  const stopPlayback = useStudioStore((s) => s.stopPlayback);
  const bpm = useEditorStore((s) => s.model?.bpm ?? 120);
  const editModel = useEditorStore((s) => s.editModel);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 md:flex-nowrap">
      <fieldset
        className="m-0 flex min-w-0 flex-wrap items-center gap-1 border-0 p-0 md:flex-nowrap"
        aria-label={messages.topbar.transportAria}
      >
        <HoverTip id="playPattern">
          <Button
            size="sm"
            variant={playingMark === "pattern" ? "primary" : "default"}
            onClick={() => void playWhat("pattern")}
          >
            <PlayIcon className="size-3" aria-hidden="true" />
            {messages.topbar.playPattern}
          </Button>
        </HoverTip>

        <HoverTip id="playSong">
          <Button
            size="sm"
            variant={playingMark === "song" ? "primary" : "default"}
            onClick={() => void playWhat("song")}
          >
            <PlayIcon className="size-3" aria-hidden="true" />
            {messages.topbar.playSong}
          </Button>
        </HoverTip>

        <HoverTip id="stop">
          <Button
            size="sm"
            variant="dark"
            onClick={() => void stopPlayback()}
            aria-label={messages.topbar.stopAria}
          >
            <SquareIcon className="size-3 fill-current" aria-hidden="true" />
            {messages.topbar.stop}
          </Button>
        </HoverTip>

        <HoverTip id="loop">
          <Toggle pressed={loop} onPressedChange={setLoop} aria-label={messages.topbar.loopAria}>
            <RepeatIcon className="size-3" aria-hidden="true" />
            {messages.topbar.loop}
          </Toggle>
        </HoverTip>

        <HoverTip id="focus">
          <Toggle pressed={focus} onPressedChange={setFocus} aria-label={messages.topbar.focusAria}>
            <TargetIcon className="size-3" aria-hidden="true" />
            {messages.topbar.focus}
          </Toggle>
        </HoverTip>
      </fieldset>

      <Separator orientation="vertical" className="hidden sm:block" />

      <div className="hidden lg:inline-flex items-center">
        <LcdReadout
          label="BPM"
          value={Math.round(bpm)}
          min={40}
          max={240}
          step={1}
          defaultValue={96}
          tone="orange"
          size="sm"
          aria-label="Global Tempo BPM"
          onValueChange={(next) => {
            editModel((draft) => {
              draft.bpm = Math.max(40, Math.min(240, Math.round(next)));
            });
          }}
        />
      </div>

      <NowPlayingBar />
    </div>
  );
}
