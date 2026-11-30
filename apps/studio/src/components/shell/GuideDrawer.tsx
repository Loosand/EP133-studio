import { SCREEN_LAYERS, type ScreenLayerId } from "@ep133/hardware/screen-data";
import { Button, PlainButton } from "@ep133/ui/button";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ep133/ui/drawer";
import { Input } from "@ep133/ui/input";
import { ComboDiagram, type ComboStep, type KeycapBadgeProps } from "@ep133/ui/keycap-badge";
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from "@ep133/ui/tabs";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  CircleIcon,
  PlayIcon,
  SearchIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { studioToaster } from "@/components/ui/toast";
import { type CheatsheetCategory, getGuideContent, type ScreenCategory } from "@/domain/ep133-guide-data";
import { useEditorStore } from "@/stores/editor-store";
import { type GuideTab, useGuideStore } from "@/stores/guide-store";
import { useI18n } from "@/stores/i18n-store";
import { useStudioStore } from "@/stores/studio-store";

const ATLAS_LAYERS: readonly ScreenLayerId[] = [
  "ambient",
  "dialX",
  "dialY",
  "batteryIcon",
  "keysIcon",
  "faderIcon",
  "syncIcon",
  "midiIcon",
  "barBadge",
  "bpmBadge",
  "metronomeIcon",
  "stereoIcon",
  "recIcon",
  "playIcon",
  "loopIcon",
  "fxIcon",
  "modeSound",
  "modeMain",
  "modeTempo",
  "modeSystem",
  "swingIcon",
  "groupA",
  "groupB",
  "groupC",
  "groupD",
  "meterA",
  "meterB",
  "meterC",
  "meterD",
  "rightMeterTop",
  "rightMeterMid",
  "rightMeterBot",
];

const SCREEN_CATEGORY_ORDER: readonly ScreenCategory[] = ["mode", "group", "transport", "io"];

const HARDWARE_KEY_PATTERN =
  /\b(SHIFT|MAIN|SOUND|PLAY|REC|RECORD|ERASE|COMMIT|TEMPO|FX|KEYS|FADER|SAMPLE|SYSTEM|ENTER|HOLD|TIMING|LOOP|OUTPUT|COPY|PASTE|PAD)\b/;

function inferKeycapTone(token: string): KeycapBadgeProps["tone"] {
  const upper = token.toUpperCase();
  if (/\b(REC|RECORD|FX|ENTER|COMMIT|SAMPLE)\b/.test(upper)) return "orange";
  if (
    /\b(SHIFT|MAIN|SOUND|TEMPO|ERASE|PLAY|SYSTEM|KEYS|FADER|TIMING|OUTPUT|LOOP|COPY|PASTE)\b/.test(
      upper,
    )
  ) {
    return "ink";
  }
  if (/^(A|B|C|D|A[–-]D|GROUP|PAD)/.test(upper)) return "grey";
  return "chassis";
}

function parseComboSteps(raw: string): ComboStep[] | null {
  const normalized = raw.trim();
  if (!normalized) return null;
  const hasComboSignal =
    normalized.includes("+") ||
    normalized.includes("→") ||
    normalized.includes("->") ||
    HARDWARE_KEY_PATTERN.test(normalized);
  if (!hasComboSignal) return null;

  const parts = normalized
    .replace(/->/g, " → ")
    .replace(/\+\s*\+(?=\s|$)/g, "+ __PLUS_KEY__")
    .split(/(\+|→)/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) return null;

  const steps: ComboStep[] = [];
  for (const part of parts) {
    if (part === "+" || part === "→") {
      steps.push({ type: "op", symbol: part });
      continue;
    }

    let gesture: KeycapBadgeProps["gesture"];
    let label = part === "__PLUS_KEY__" ? "+" : part;
    const holdMatch = /^(?:HOLD|长按|按住)\s+(.+)$/i.exec(label);
    if (holdMatch?.[1]) {
      gesture = "hold";
      label = holdMatch[1].trim();
    }

    const knobMatch = /^(?:KNOB\s+)?(X|Y|VOL)$/i.exec(label);
    if (knobMatch?.[1]) {
      const knobLabel = knobMatch[1].toUpperCase() as "X" | "Y" | "VOL";
      steps.push({ type: "knob", label: knobLabel, direction: "both" });
      continue;
    }

    if (label.length > 26 && steps.length === 0 && !parts.includes("+") && !parts.includes("→")) {
      return null;
    }

    steps.push({
      type: "key",
      label,
      tone: inferKeycapTone(label),
      size: "sm",
      gesture,
    });
  }

  return steps.some((step) => step.type !== "op") ? steps : null;
}

export function GuideDrawer() {
  const { locale, messages } = useI18n();
  const open = useGuideStore((s) => s.open);
  const setOpen = useGuideStore((s) => s.setOpen);
  const tab = useGuideStore((s) => s.tab);
  const setTab = useGuideStore((s) => s.setTab);
  const activeLessonId = useGuideStore((s) => s.activeLessonId);
  const setActiveLesson = useGuideStore((s) => s.setActiveLesson);
  const completedLessons = useGuideStore((s) => s.completedLessons);
  const toggleLessonDone = useGuideStore((s) => s.toggleLessonDone);

  const setView = useStudioStore((s) => s.setView);

  const content = useMemo(() => getGuideContent(locale), [locale]);
  const activeLesson = content.lessons.find((l) => l.id === activeLessonId) ?? content.lessons[0];
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>("scene");
  const [selectedScreenLayer, setSelectedScreenLayer] = useState<ScreenLayerId>("modeMain");
  const [comboCategory, setComboCategory] = useState<"all" | CheatsheetCategory>("all");
  const [comboQuery, setComboQuery] = useState("");

  const activeWorkflow =
    content.workflowNodes.find((n) => n.id === selectedWorkflowId) ?? content.workflowNodes[0];
  const activeIconDoc =
    content.screenIcons.find((ic) => ic.layerId === selectedScreenLayer) ?? content.screenIcons[0];

  const highlightedSet = useMemo(() => {
    const list = activeIconDoc?.highlightLayers ?? [selectedScreenLayer];
    return new Set<ScreenLayerId>(list);
  }, [activeIconDoc, selectedScreenLayer]);

  const filteredCombos = useMemo(() => {
    const q = comboQuery.trim().toLowerCase();
    return content.cheatsheetItems.filter((item) => {
      if (comboCategory !== "all" && item.category !== comboCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.keys.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        (item.knobHint?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [content.cheatsheetItems, comboCategory, comboQuery]);

  const gd = messages.guideDrawer;
  const activeWorkflowComboSteps = useMemo(
    () => (activeWorkflow ? parseComboSteps(activeWorkflow.hardwareCombo) : null),
    [activeWorkflow],
  );
  const commitComboSteps = useMemo(
    () => parseComboSteps(content.commitCallout.keys),
    [content.commitCallout.keys],
  );

  const handleLoadDemo = () => {
    if (!activeLesson?.demoPattern) return;
    useEditorStore.getState().loadPattern(activeLesson.demoPattern.name, activeLesson.demoPattern.text);
    const studio = useStudioStore.getState();
    if (!studio.server?.connection.connected && !studio.browserSound) {
      studio.toggleBrowserSound(true);
    }
    setView(activeLesson.targetView);
    studioToaster.success((copy) => copy.guideDrawer.loadDemoLoaded);
  };

  return (
    <Drawer open={open} onOpenChange={setOpen} side="right">
      <DrawerBackdrop />
      <DrawerContent
        aria-label={gd.title}
        className="overflow-x-hidden data-[side=right]:w-[min(580px,95vw)]"
      >
        <div className="flex min-w-0 items-center justify-between gap-2 border-b border-te-ink bg-paper-2 px-4 py-3">
          <div className="min-w-0 flex-1">
            <DrawerTitle>{gd.title}</DrawerTitle>
            <DrawerDescription>{gd.subtitle}</DrawerDescription>
          </div>
          <DrawerClose aria-label={gd.closeAria} className="shrink-0">
            <XIcon className="size-3.5" aria-hidden="true" />
          </DrawerClose>
        </div>

        <Tabs
          value={tab}
          onValueChange={(next) => {
            if (next) setTab(next as GuideTab);
          }}
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden"
        >
          <div className="border-b border-te-ink bg-paper px-4 py-2">
            <TabsList aria-label={gd.title} className="w-full justify-between">
              <TabsTab value="lessons" className="flex-1 text-[10.5px]">
                {gd.tabs.lessons}
              </TabsTab>
              <TabsTab value="workflow" className="flex-1 text-[10.5px]">
                {gd.tabs.workflow}
              </TabsTab>
              <TabsTab value="screen" className="flex-1 text-[10.5px]">
                {gd.tabs.screen}
              </TabsTab>
              <TabsTab value="combos" className="flex-1 text-[10.5px]">
                {gd.tabs.combos}
              </TabsTab>
              <TabsIndicator />
            </TabsList>
          </div>

          <div className="thin-scroll min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4">
            <TabsPanel value="lessons" className="flex min-w-0 flex-col gap-3">
              <div className="flex items-center justify-between gap-2 rounded-sm border border-te-ink/30 bg-paper-2 px-2.5 py-1.5 font-mono text-[11px]">
                <span className="text-te-ink-2">{gd.progressLabel}</span>
                <span className="font-num font-bold text-te-orange">
                  {completedLessons.length} / {content.lessons.length}
                </span>
              </div>

              <div className="grid min-w-0 grid-cols-5 gap-1.5">
                {content.lessons.map((lesson) => {
                  const selected = lesson.id === activeLesson?.id;
                  const done = completedLessons.includes(lesson.id);
                  return (
                    <PlainButton
                      key={lesson.id}
                      type="button"
                      onClick={() => setActiveLesson(lesson.id)}
                      className={`flex min-w-0 flex-col items-start rounded-sm border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? "border-te-ink bg-te-orange text-te-ink shadow-te-key"
                          : "border-te-ink/40 bg-paper text-te-ink-2 hover:border-te-ink hover:text-te-ink"
                      }`}
                    >
                      <span className="flex w-full items-center justify-between font-num text-[11px] font-bold">
                        <span>{lesson.num}</span>
                        {done ? <CheckCircle2Icon className="size-3 text-te-ink" aria-hidden="true" /> : null}
                      </span>
                      <span className="mt-0.5 line-clamp-1 font-mono text-[9px]">{lesson.duration}</span>
                    </PlainButton>
                  );
                })}
              </div>

              {activeLesson ? (
                <article className="min-w-0 space-y-3 break-words rounded-sm border border-te-ink bg-te-white p-3.5 shadow-te-bevel-soft">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-xs bg-te-ink px-1.5 py-0.5 font-num text-[10px] font-bold text-paper">
                      {activeLesson.num} · {activeLesson.duration}
                    </span>
                    <PlainButton
                      type="button"
                      onClick={() => toggleLessonDone(activeLesson.id)}
                      className="inline-flex items-center gap-1 rounded-xs border border-te-ink/40 bg-paper px-2 py-0.5 font-mono text-[10px] font-semibold text-te-ink hover:border-te-ink cursor-pointer"
                    >
                      {completedLessons.includes(activeLesson.id) ? (
                        <>
                          <CheckCircle2Icon className="size-3 text-te-orange" aria-hidden="true" />
                          {gd.doneBadge}
                        </>
                      ) : (
                        <>
                          <CircleIcon className="size-3 text-te-muted" aria-hidden="true" />
                          {gd.markDone}
                        </>
                      )}
                    </PlainButton>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-te-ink">{activeLesson.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-te-ink-2">{activeLesson.summary}</p>
                    <p className="mt-1 font-mono text-[10.5px] font-semibold text-te-orange">
                      {activeLesson.hardwareRef}
                    </p>
                  </div>

                  <ol className="m-0 space-y-2 border-y border-paper-3 py-2.5 pl-0 list-none">
                    {activeLesson.steps.map((stepText, idx) => (
                      <li
                        key={`${activeLesson.id}-${stepText.slice(0, 24)}`}
                        className="flex items-start gap-2 text-xs text-te-ink"
                      >
                        <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-xs border border-te-ink bg-paper-2 font-num text-[10px] font-bold text-te-ink">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed">{stepText}</span>
                      </li>
                    ))}
                  </ol>

                  <div className="rounded-sm border border-te-ink/30 bg-te-orange-soft/60 px-2.5 py-2 text-[11px] leading-relaxed text-te-ink-2">
                    <SparklesIcon className="mr-1 inline size-3.5 text-te-orange" aria-hidden="true" />
                    {activeLesson.tip}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {activeLesson.demoPattern ? (
                      <Button size="sm" variant="primary" onClick={handleLoadDemo}>
                        <PlayIcon className="size-3" aria-hidden="true" />
                        {gd.loadDemo}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant={activeLesson.demoPattern ? "default" : "primary"}
                      onClick={() => setView(activeLesson.targetView)}
                    >
                      {gd.jumpView}: {messages.nav[activeLesson.targetView]}
                      <ArrowRightIcon className="size-3" aria-hidden="true" />
                    </Button>
                  </div>
                </article>
              ) : null}
            </TabsPanel>

            <TabsPanel value="workflow" className="flex flex-col gap-3">
              <p className="text-xs leading-relaxed text-te-ink-2">{gd.workflowIntro}</p>

              <div className="flex flex-wrap items-center gap-1.5">
                {content.workflowNodes.map((node, idx) => {
                  const selected = node.id === activeWorkflow?.id;
                  return (
                    <div key={node.id} className="flex items-center gap-1.5">
                      <PlainButton
                        type="button"
                        onClick={() => setSelectedWorkflowId(node.id)}
                        className={`rounded-sm border px-2.5 py-1.5 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                          selected
                            ? "border-te-ink bg-te-orange text-te-ink shadow-te-key"
                            : "border-te-ink/50 bg-paper text-te-ink-2 hover:border-te-ink hover:text-te-ink"
                        }`}
                      >
                        {node.title.split("（")[0]?.split(" (")[0]}
                      </PlainButton>
                      {idx < content.workflowNodes.length - 1 ? (
                        <ArrowRightIcon className="size-3 text-te-muted" aria-hidden="true" />
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {activeWorkflow ? (
                <div className="space-y-2.5 rounded-sm border border-te-ink bg-te-white p-3.5 shadow-te-bevel-soft">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-te-ink">{activeWorkflow.title}</h3>
                    <span className="rounded-xs border border-te-ink/35 bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-te-ink">
                      {activeWorkflow.badge}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-te-ink-2">{activeWorkflow.plainExplain}</p>
                  {activeWorkflowComboSteps ? (
                    <ComboDiagram steps={activeWorkflowComboSteps} />
                  ) : (
                    <p className="font-mono text-[10.5px] font-semibold text-te-orange">
                      {activeWorkflow.hardwareCombo}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-3 pt-2">
                    <span className="text-[11px] text-te-ink-2">{activeWorkflow.studioNote}</span>
                    <Button size="sm" variant="default" onClick={() => setView(activeWorkflow.studioView)}>
                      {gd.jumpView}: {messages.nav[activeWorkflow.studioView]}
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="rounded-sm border border-te-ink bg-te-orange-soft/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-te-ink">
                    {content.commitCallout.title}
                  </span>
                  {commitComboSteps ? (
                    <ComboDiagram steps={commitComboSteps} />
                  ) : (
                    <kbd className="rounded-xs border border-te-ink bg-te-orange px-1.5 py-0.5 font-mono text-[10px] font-bold text-te-ink">
                      {content.commitCallout.keys}
                    </kbd>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-te-ink-2">{content.commitCallout.body}</p>
              </div>
            </TabsPanel>

            <TabsPanel value="screen" className="flex flex-col gap-3">
              <p className="text-xs text-te-ink-2">{gd.screenIntro}</p>

              <div className="overflow-hidden rounded-sm border-2 border-te-ink bg-te-screen p-2 shadow-te-bevel">
                <svg
                  viewBox="0 0 890 251"
                  role="img"
                  aria-label="EP-133 Super Segment interactive icon map"
                  className="block h-auto w-full select-none"
                >
                  <rect width="890" height="251" fill="#000000" />
                  <rect
                    x="331"
                    y="47"
                    width="144"
                    height="73"
                    rx="5"
                    fill="#0b0b0b"
                    stroke="#1b1a19"
                    strokeWidth="1"
                  />
                  {ATLAS_LAYERS.map((layerId) => {
                    const lit = highlightedSet.has(layerId);
                    const paths = SCREEN_LAYERS[layerId];
                    return (
                      <g
                        key={layerId}
                        data-layer={layerId}
                        style={{
                          opacity: lit ? 1 : layerId === "ambient" ? 0.08 : 0.14,
                          filter: lit ? "drop-shadow(0 0 3px rgba(255,255,255,0.45))" : undefined,
                          transition: "opacity 120ms ease",
                        }}
                      >
                        {paths.map((p) => (
                          <path key={p.id} d={p.d} fill={p.fill} fillRule="evenodd" />
                        ))}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {activeIconDoc ? (
                <div className="rounded-sm border border-te-ink bg-te-white p-3 shadow-te-bevel-soft">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="font-mono text-xs text-te-ink">{activeIconDoc.label}</strong>
                    <span className="rounded-xs bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-te-ink-2">
                      {gd.screenCategories[activeIconDoc.category]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-te-ink-2">{activeIconDoc.meaning}</p>
                  <p className="mt-1 font-mono text-[10.5px] font-semibold text-te-orange">
                    {gd.howToTriggerLabel}: {activeIconDoc.howToTrigger}
                  </p>
                </div>
              ) : null}

              <div className="space-y-2">
                {SCREEN_CATEGORY_ORDER.map((cat) => {
                  const icons = content.screenIcons.filter((ic) => ic.category === cat);
                  return (
                    <div key={cat} className="space-y-1">
                      <h4 className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted">
                        {gd.screenCategories[cat]}
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {icons.map((ic) => {
                          const selected = ic.layerId === selectedScreenLayer;
                          return (
                            <PlainButton
                              key={ic.layerId}
                              type="button"
                              onClick={() => setSelectedScreenLayer(ic.layerId)}
                              onMouseEnter={() => setSelectedScreenLayer(ic.layerId)}
                              className={`rounded-xs border px-2 py-1 font-mono text-[10.5px] font-semibold transition-colors cursor-pointer ${
                                selected
                                  ? "border-te-ink bg-te-orange text-te-ink"
                                  : "border-te-ink/35 bg-paper text-te-ink-2 hover:border-te-ink hover:text-te-ink"
                              }`}
                            >
                              {ic.label}
                            </PlainButton>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </TabsPanel>

            <TabsPanel value="combos" className="flex flex-col gap-3">
              <div className="relative">
                <SearchIcon
                  className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-te-muted"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={comboQuery}
                  onChange={(ev) => setComboQuery(ev.currentTarget.value)}
                  placeholder={gd.searchPlaceholder}
                  aria-label={gd.searchPlaceholder}
                  className="w-full rounded-sm border border-te-ink bg-te-white py-1.5 pl-8 pr-2.5 font-mono text-xs text-te-ink focus:outline-2 focus:outline-te-orange"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", gd.categoryAll],
                    ["record", gd.categoryRecord],
                    ["edit", gd.categoryEdit],
                    ["fx", gd.categoryFx],
                    ["system", gd.categorySystem],
                  ] as const
                ).map(([catId, label]) => (
                  <PlainButton
                    key={catId}
                    type="button"
                    onClick={() => setComboCategory(catId)}
                    className={`rounded-xs border px-2 py-0.5 font-mono text-[10.5px] font-semibold cursor-pointer ${
                      comboCategory === catId
                        ? "border-te-ink bg-te-ink text-paper"
                        : "border-te-ink/35 bg-paper text-te-ink-2 hover:border-te-ink"
                    }`}
                  >
                    {label}
                  </PlainButton>
                ))}
              </div>

              {filteredCombos.length === 0 ? (
                <p className="rounded-sm border border-dashed border-paper-3 p-4 text-center font-mono text-xs text-te-muted">
                  {gd.noMatches}
                </p>
              ) : (
                <ul className="m-0 space-y-2 p-0 list-none">
                  {filteredCombos.map((item) => {
                    const comboSteps = parseComboSteps(item.keys);
                    return (
                      <li
                        key={item.id}
                        className="rounded-sm border border-te-ink/45 bg-te-white p-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-te-ink">{item.title}</strong>
                          {comboSteps ? (
                            <span className="sr-only">{item.keys}</span>
                          ) : (
                            <kbd className="rounded-xs border border-te-ink bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] font-bold text-te-orange">
                              {item.keys}
                            </kbd>
                          )}
                        </div>
                        {comboSteps ? <ComboDiagram steps={comboSteps} className="mt-1.5" /> : null}
                        <p className="mt-1.5 leading-relaxed text-te-ink-2">{item.detail}</p>
                        {item.knobHint ? (
                          <p className="mt-1 font-mono text-[10px] text-te-muted">{item.knobHint}</p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsPanel>
          </div>
        </Tabs>
      </DrawerContent>
    </Drawer>
  );
}
