import { Button } from "@ep133/ui/button";
import { Separator } from "@ep133/ui/separator";
import { Toggle } from "@ep133/ui/toggle";
import { PlayIcon, RepeatIcon, SquareIcon, TargetIcon } from "lucide-react";
import { NowPlayingBar } from "@/components/shell/NowPlayingBar";
import { HoverTip } from "@/components/ui/hover-tip";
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

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <fieldset
        className="m-0 flex min-w-0 flex-wrap items-center gap-1 border-0 p-0"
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

      <NowPlayingBar />
    </div>
  );
}
