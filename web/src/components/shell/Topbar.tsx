import {
  ActivityIcon,
  BookOpenIcon,
  CheckIcon,
  GlobeIcon,
  HelpCircleIcon,
  LayoutGridIcon,
  PlayIcon,
  RepeatIcon,
  RotateCcwIcon,
  ScrollTextIcon,
  SquareIcon,
  TargetIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { ConnectionMenu } from "@/components/shell/ConnectionMenu";
import { LiveStripBar } from "@/components/shell/LiveStripBar";
import { NowPlayingBar } from "@/components/shell/NowPlayingBar";
import { Button } from "@/components/ui/button";
import { HoverTip } from "@/components/ui/hover-tip";
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { TabsIndicator, TabsList, TabsTab } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { LOCALE_OPTIONS } from "@/i18n";
import { useGuideStore } from "@/stores/guide-store";
import { useI18n } from "@/stores/i18n-store";
import { useLayoutStore, type ViewId } from "@/stores/layout-store";
import { useLiveAudioStore } from "@/stores/live-audio-store";
import { useStudioStore } from "@/stores/studio-store";

const VIEW_IDS: readonly ViewId[] = ["beat", "song", "sounds", "device"];

export function Topbar() {
  const { locale, messages, isBeginner, setLocale, toggleMode } = useI18n();
  const guideOpen = useGuideStore((s) => s.open);
  const openGuide = useGuideStore((s) => s.openGuide);
  const usbListening = useLiveAudioStore((s) => s.metrics.listening);
  const toggleUsbListening = useLiveAudioStore((s) => s.toggleListening);
  const view = useStudioStore((s) => s.view);
  const playingMark = useStudioStore((s) => s.playingMark);
  const loop = useStudioStore((s) => s.loop);
  const setLoop = useStudioStore((s) => s.setLoop);
  const focus = useStudioStore((s) => s.focus);
  const setFocus = useStudioStore((s) => s.setFocus);
  const browserSound = useStudioStore((s) => s.browserSound);
  const toggleBrowserSound = useStudioStore((s) => s.toggleBrowserSound);
  const logOpen = useStudioStore((s) => s.logOpen);
  const toggleLog = useStudioStore((s) => s.toggleLog);
  const unreadLog = useStudioStore((s) => s.unreadLog);
  const playWhat = useStudioStore((s) => s.playWhat);
  const stopPlayback = useStudioStore((s) => s.stopPlayback);

  const editing = useLayoutStore((s) => s.editing);
  const toggleEditing = useLayoutStore((s) => s.toggleEditing);
  const hiddenModules = useLayoutStore((s) => s.views[view].hidden);
  const showModule = useLayoutStore((s) => s.showModule);
  const resetView = useLayoutStore((s) => s.resetView);

  return (
    <header className="sticky top-0 z-30 border-b-[2px] border-te-ink bg-te-chassis shadow-[0_3px_0_rgba(35,31,32,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1.5 px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1.5 select-none">
            <span className="inline-flex size-6 items-center justify-center rounded-[3px] border-[1.5px] border-te-ink bg-te-orange font-mono text-[11px] font-black text-te-ink shadow-te-key">
              EP
            </span>
            <div className="hidden 2xl:block leading-tight">
              <div className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-te-ink">
                K.O. II
              </div>
              <div className="font-mono text-[8.5px] uppercase tracking-[0.11em] text-te-muted">
                EP-133 STUDIO
              </div>
            </div>
          </div>

          <TabsList aria-label={messages.nav.workspaceViews}>
            {VIEW_IDS.map((tabId) => (
              <TabsTab key={tabId} value={tabId} className="px-2 py-1 text-[10.5px]">
                {messages.nav[tabId]}
              </TabsTab>
            ))}
            <TabsIndicator />
          </TabsList>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <fieldset
            className="m-0 flex items-center gap-1 border-0 p-0"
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

          <NowPlayingBar />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <HoverTip id="connection" align="end">
            <ConnectionMenu />
          </HoverTip>

          <HoverTip id="usbAudio" align="end">
            <Toggle
              pressed={usbListening}
              onPressedChange={() => void toggleUsbListening(messages.liveStrip.errorFallback)}
              aria-label={messages.liveStrip.listen}
              className="px-1.5"
            >
              <ActivityIcon className="size-3.5" aria-hidden="true" />
              USB
            </Toggle>
          </HoverTip>

          <HoverTip id="browserSound" align="end">
            <Toggle
              pressed={browserSound}
              onPressedChange={(pressed) => toggleBrowserSound(pressed)}
              aria-label={messages.topbar.browserSoundAria}
            >
              {browserSound ? (
                <Volume2Icon className="size-3.5" aria-hidden="true" />
              ) : (
                <VolumeXIcon className="size-3.5" aria-hidden="true" />
              )}
              {messages.topbar.browserSound}
            </Toggle>
          </HoverTip>

          <HoverTip id="log" align="end">
            <Button
              size="sm"
              variant={logOpen ? "primary" : "default"}
              onClick={toggleLog}
              aria-label={messages.topbar.logAria}
            >
              <ScrollTextIcon className="size-3.5" aria-hidden="true" />
              {messages.topbar.log}
              {unreadLog > 0 ? (
                <span className="ml-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-te-ink px-1 font-num text-[10px] font-bold text-paper">
                  {unreadLog}
                </span>
              ) : null}
            </Button>
          </HoverTip>

          <HoverTip id="layout" align="end">
            <Toggle
              pressed={editing}
              onPressedChange={() => toggleEditing()}
              aria-label={messages.topbar.layoutAria}
            >
              <LayoutGridIcon className="size-3.5" aria-hidden="true" />
              {messages.topbar.layout}
            </Toggle>
          </HoverTip>

          <HoverTip id="modeToggle" align="end">
            <Toggle
              pressed={isBeginner}
              onPressedChange={() => toggleMode()}
              aria-label={messages.topbar.modeAria}
            >
              <BookOpenIcon className="size-3.5" aria-hidden="true" />
              {isBeginner ? messages.topbar.beginnerMode : messages.topbar.proMode}
            </Toggle>
          </HoverTip>

          <Menu>
            <MenuTrigger aria-label={messages.topbar.languageAria}>
              <GlobeIcon className="size-3.5 text-te-muted" aria-hidden="true" />
              <span className="font-mono text-[11px] font-semibold">{messages.meta.shortLabel}</span>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuGroup>
                <MenuGroupLabel>{messages.topbar.languageGroup}</MenuGroupLabel>
                {LOCALE_OPTIONS.map((opt) => (
                  <MenuItem key={opt.id} onSelect={() => setLocale(opt.id)}>
                    <span>{opt.label}</span>
                    {locale === opt.id ? (
                      <CheckIcon className="size-3.5 text-te-orange" aria-hidden="true" />
                    ) : null}
                  </MenuItem>
                ))}
              </MenuGroup>
            </MenuContent>
          </Menu>

          <HoverTip id="guide" align="end">
            <Button
              size="sm"
              variant={guideOpen ? "primary" : "default"}
              onClick={() => openGuide()}
              aria-label={messages.topbar.guideAria}
              className="px-1.5"
            >
              <HelpCircleIcon className="size-3.5" aria-hidden="true" />
            </Button>
          </HoverTip>
        </div>
      </div>

      <LiveStripBar />

      {editing ? (
        <div
          data-slot="layout-edit-bar"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-te-ink bg-te-orange-soft px-3 py-1.5 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-ink">
              {messages.topbar.layoutEdit} · {view.toUpperCase()}
            </span>
            {hiddenModules.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] text-te-ink-2">{messages.topbar.hidden}</span>
                {hiddenModules.map((id) => (
                  <Button key={id} size="sm" variant="outline" onClick={() => showModule(view, id)}>
                    + {messages.modules[id].title}
                  </Button>
                ))}
              </div>
            ) : (
              <span className="text-[11px] text-te-ink-2">{messages.topbar.layoutHint}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="default" onClick={() => resetView(view)}>
              <RotateCcwIcon className="size-3" aria-hidden="true" />
              {messages.topbar.resetView}
            </Button>
            <Button size="sm" variant="dark" onClick={toggleEditing}>
              {messages.topbar.done}
            </Button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
