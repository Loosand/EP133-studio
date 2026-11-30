import { GROUP_BASE, type GroupId, type PadKey } from "@ep133/core/device";
import { Button, PlainButton } from "@ep133/ui/button";
import { Input } from "@ep133/ui/input";
import { InstrumentSection } from "@ep133/ui/instrument-section";
import { ComboDiagram } from "@ep133/ui/keycap-badge";
import { SegmentedControl, SegmentedControlItem } from "@ep133/ui/segmented-control";
import { StatusPill } from "@ep133/ui/status-pill";
import {
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleIcon,
  PlayIcon,
  SearchIcon,
  SquareIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GuideMarkdownView } from "@/components/learn/GuideMarkdownView";
import { highlightsToComboSteps } from "@/components/learn/LearnHardwareUnit";
import { extractControlsFromMarkdown } from "@/domain/learn/control-registry";
import type {
  AudioDemoSpec,
  ControlHighlight,
  GuideCatalogEntry,
  HardwareControlId,
  TutorialDocument,
  TutorialSection,
} from "@/domain/learn/types";
import { subscribeStudioVerification, type VerificationState } from "@/domain/learn/verify-engine";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { type LearnViewMode, useLearnStore } from "@/stores/learn-store";
import { useStudioStore } from "@/stores/studio-store";

export interface TutorialArchetypeRendererProps {
  doc: TutorialDocument;
  docLang: "zh-CN" | "en";
  onSelectChapter: (id: string) => void;
  onNavigateDoc: (resolvedRelPath: string) => void;
}

function entryDisplayTitle(entry: GuideCatalogEntry, lang: "zh-CN" | "en"): string {
  return lang === "zh-CN" ? (entry.zhTitle ?? entry.title) : entry.title;
}

function padCellToKeyAndId(rawPad: string): { padKey: PadKey; ctrlId: HardwareControlId } | null {
  const norm = rawPad.trim().toUpperCase();
  if (norm === ".") return { padKey: ".", ctrlId: "PAD_DOT" };
  if (norm === "0") return { padKey: "0", ctrlId: "PAD_0" };
  if (norm === "ENTER") return { padKey: "Enter", ctrlId: "PAD_ENTER" };
  if (/^[1-9]$/.test(norm)) {
    return {
      padKey: norm as PadKey,
      ctrlId: `PAD_${norm}` as HardwareControlId,
    };
  }
  return null;
}

function groupCellToId(rawGroup: string): { group: GroupId; ctrlId: HardwareControlId } | null {
  const norm = rawGroup.trim().toUpperCase();
  if (norm === "A" || norm === "B" || norm === "C" || norm === "D") {
    return {
      group: norm as GroupId,
      ctrlId: `GROUP_${norm}` as HardwareControlId,
    };
  }
  return null;
}

function ControlComboStrip({ controls }: { controls: readonly ControlHighlight[] }) {
  const { messages } = useI18n();
  const setBaseHighlights = useLearnStore((s) => s.setBaseHighlights);

  if (controls.length === 0) {
    return <p className="m-0 font-mono text-xs text-te-muted">{messages.learn.noControlsHint}</p>;
  }

  const steps = highlightsToComboSteps(controls, (id) => {
    setBaseHighlights([{ id, intent: "press" }]);
  });

  return (
    <div data-slot="tutorial-combo-strip" className="py-1">
      <ComboDiagram steps={steps} />
    </div>
  );
}

function AudioDemoStrip({ demos }: { demos: readonly AudioDemoSpec[] }) {
  const { messages } = useI18n();
  const playingMark = useStudioStore((s) => s.playingMark);

  if (demos.length === 0) return null;

  const handleToggleDemo = (demo: AudioDemoSpec) => {
    const mark = `name:learn-demo:${demo.id}` as const;
    const studio = useStudioStore.getState();
    if (studio.playingMark === mark) {
      void studio.stopPlayback();
      return;
    }
    if (!studio.browserSound) {
      studio.toggleBrowserSound(true);
    }
    void studio.playWhat(demo.notationText, { mark, now: true, loop: true });
  };

  return (
    <div className="space-y-1.5 border-t border-te-line-soft pt-2">
      <div className="font-mono text-xs font-bold uppercase tracking-wider text-te-muted">
        {messages.learn.demosLabel}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {demos.map((demo) => {
          const mark = `name:learn-demo:${demo.id}` as const;
          const active = playingMark === mark;
          return (
            <Button
              key={demo.id}
              size="xs"
              variant={active ? "primary" : "tactile"}
              onClick={() => handleToggleDemo(demo)}
            >
              {active ? (
                <SquareIcon className="size-3 shrink-0" aria-hidden="true" />
              ) : (
                <PlayIcon className="size-3 shrink-0" aria-hidden="true" />
              )}
              <span>{active ? messages.learn.stopDemo : demo.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}

function StepVerifyBar({
  section,
  completed,
  onToggleCompleted,
}: {
  section: TutorialSection;
  completed: boolean;
  onToggleCompleted: (force?: boolean) => void;
}) {
  const { messages } = useI18n();
  const ml = messages.learn;
  const virtualControlSeq = useLearnStore((s) => s.virtualControlSeq);
  const lastVirtualControl = useLearnStore((s) => s.lastVirtualControl);

  const [verifyState, setVerifyState] = useState<VerificationState>({
    passed: false,
    hitCount: 0,
    velocitySpread: 0,
    activatedControls: [],
  });
  const subRef = useRef<ReturnType<typeof subscribeStudioVerification> | null>(null);
  const completedRef = useRef(completed);
  completedRef.current = completed;

  useEffect(() => {
    const rule = section.verify;
    if (!rule) {
      subRef.current = null;
      setVerifyState({ passed: false, hitCount: 0, velocitySpread: 0, activatedControls: [] });
      return;
    }

    const handle = subscribeStudioVerification(rule, (next) => {
      setVerifyState(next);
      if (next.passed && !completedRef.current) {
        onToggleCompleted(true);
      }
    });
    subRef.current = handle;
    return () => {
      handle.dispose();
      subRef.current = null;
    };
  }, [section.verify, onToggleCompleted]);

  useEffect(() => {
    if (virtualControlSeq === 0 || !lastVirtualControl || !subRef.current) return;
    subRef.current.onVirtualControl(lastVirtualControl);
  }, [virtualControlSeq, lastVirtualControl]);

  const rule = section.verify;
  const isPassed = completed || verifyState.passed;
  const statusLabel = isPassed
    ? ml.verifyPassed
    : rule?.kind === "device_pad_hit" && verifyState.hitCount > 0
      ? `${ml.verifyPendingHits}: ${verifyState.hitCount}/${rule.count}`
      : ml.verifyReady;

  return (
    <div
      data-slot="step-verify-bar"
      className="flex flex-wrap items-center justify-between gap-2 border-t border-te-line-soft pt-2.5"
    >
      <StatusPill tone={isPassed ? "good" : "neutral"} label={statusLabel} />
      <Button size="xs" variant={completed ? "default" : "primary"} onClick={() => onToggleCompleted()}>
        {completed ? (
          <CheckCircle2Icon className="size-3.5 shrink-0 text-good" aria-hidden="true" />
        ) : (
          <CircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{completed ? ml.doneBadge : ml.markDone}</span>
      </Button>
    </div>
  );
}

function SectionDetailBody({
  section,
  docPath,
  onNavigateDoc,
  onHoverControl,
  onClickControl,
  tableFilter,
  onTableRowClick,
}: {
  section: TutorialSection;
  docPath: string;
  onNavigateDoc: (resolvedRelPath: string) => void;
  onHoverControl: (ctrl: ControlHighlight | null) => void;
  onClickControl: (ctrl: ControlHighlight) => void;
  tableFilter?: string;
  onTableRowClick?: (cells: string[]) => void;
}) {
  const { messages } = useI18n();
  const ml = messages.learn;

  return (
    <div className="space-y-3">
      {section.controls.length > 0 ? <ControlComboStrip controls={section.controls} /> : null}
      <GuideMarkdownView
        markdown={section.rawMarkdown}
        docPath={docPath}
        onNavigateDoc={onNavigateDoc}
        onHoverControl={onHoverControl}
        onClickControl={onClickControl}
        tableFilter={tableFilter}
        onTableRowClick={onTableRowClick}
        noTableMatchesLabel={ml.noTableMatches}
      />
      {section.demos && section.demos.length > 0 ? <AudioDemoStrip demos={section.demos} /> : null}
      {section.theoryNote ? (
        <InstrumentSection
          variant="flush"
          collapsible
          defaultOpen={false}
          index={ml.theoryLabel}
          title={section.theoryNote.title}
        >
          <p className="m-0 text-xs leading-relaxed text-te-ink-2">{section.theoryNote.body}</p>
        </InstrumentSection>
      ) : null}
    </div>
  );
}

export function TutorialArchetypeRenderer({
  doc,
  docLang,
  onSelectChapter,
  onNavigateDoc,
}: TutorialArchetypeRendererProps) {
  const { messages } = useI18n();
  const ml = messages.learn;

  const viewMode = useLearnStore((s) => s.viewMode);
  const setViewMode = useLearnStore((s) => s.setViewMode);
  const activeStepIndex = useLearnStore((s) => s.activeStepIndex);
  const setActiveStepIndex = useLearnStore((s) => s.setActiveStepIndex);
  const completedSteps = useLearnStore((s) => s.completedSteps);
  const toggleStepCompleted = useLearnStore((s) => s.toggleStepCompleted);
  const setBaseHighlights = useLearnStore((s) => s.setBaseHighlights);
  const setHoveredHighlights = useLearnStore((s) => s.setHoveredHighlights);
  const setScreenPreview = useLearnStore((s) => s.setScreenPreview);

  const [tableFilter, setTableFilter] = useState("");
  const completedForDoc = completedSteps[doc.id] ?? [];

  const boundedStepIndex = doc.sections.length > 0 ? Math.min(activeStepIndex, doc.sections.length - 1) : 0;
  const activeSection = doc.sections[boundedStepIndex];

  useEffect(() => {
    if (doc.archetype === "step-flow") {
      if (viewMode === "step" && activeSection) {
        setBaseHighlights(activeSection.controls);
        setScreenPreview(activeSection.screenPreview ?? null);
      } else {
        const first = doc.sections[0];
        setBaseHighlights(first?.controls ?? doc.introControls);
        setScreenPreview(first?.screenPreview ?? null);
      }
    } else if (doc.archetype === "topic-cards") {
      const first = doc.sections[0];
      setBaseHighlights(first?.controls ?? doc.introControls);
      setScreenPreview(null);
    } else {
      setBaseHighlights(doc.introControls.length > 0 ? doc.introControls : (doc.sections[0]?.controls ?? []));
      setScreenPreview(doc.sections[0]?.screenPreview ?? null);
    }

    return () => {
      setHoveredHighlights(null);
      setScreenPreview(null);
    };
  }, [
    doc.archetype,
    doc.introControls,
    doc.sections,
    viewMode,
    activeSection,
    setBaseHighlights,
    setHoveredHighlights,
    setScreenPreview,
  ]);

  const handleHoverControl = (ctrl: ControlHighlight | null) => {
    setHoveredHighlights(ctrl ? [ctrl] : null);
  };

  const handleClickControl = (ctrl: ControlHighlight) => {
    setBaseHighlights([ctrl]);
  };

  const handleTableRowClick = useMemo(() => {
    if (doc.id === "14.2") {
      return (cells: string[]) => {
        const groupParsed = groupCellToId(cells[2] ?? "");
        const padParsed = padCellToKeyAndId(cells[3] ?? "");
        if (!groupParsed || !padParsed) return;
        setBaseHighlights([
          { id: groupParsed.ctrlId, intent: "press" },
          { id: padParsed.ctrlId, intent: "press" },
        ]);
        const fullLabel = `${groupParsed.group}${padParsed.padKey}`;
        if (GROUP_BASE[groupParsed.group] !== undefined) {
          void useEditorStore.getState().auditionPad(fullLabel);
        }
      };
    }
    return (cells: string[]) => {
      const rowControls = extractControlsFromMarkdown(cells.join(" "));
      if (rowControls.length > 0) {
        setBaseHighlights(rowControls);
      }
    };
  }, [doc.id, setBaseHighlights]);

  // R1: Hub Archetype
  if (doc.archetype === "hub") {
    return (
      <div className="space-y-4">
        <h2 className="m-0 text-base font-bold tracking-tight text-te-ink">{doc.title}</h2>
        {doc.introMarkdown ? (
          <GuideMarkdownView
            markdown={doc.introMarkdown}
            docPath={doc.docPath}
            onNavigateDoc={onNavigateDoc}
            onHoverControl={handleHoverControl}
            onClickControl={handleClickControl}
          />
        ) : null}

        <div className="space-y-2 border-t border-te-line-soft pt-3">
          <div className="font-mono text-xs font-bold uppercase tracking-wider text-te-muted">
            {ml.childChapters}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {doc.children.map((child) => {
              const childDoneCount = completedSteps[child.id]?.length ?? 0;
              return (
                <PlainButton
                  key={child.id}
                  type="button"
                  onClick={() => onSelectChapter(child.id)}
                  className="flex cursor-pointer flex-col items-start gap-1 rounded-sm border border-line bg-te-white p-3 text-left transition-colors hover:border-te-orange"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="rounded-xs bg-te-ink px-1.5 py-0.5 font-num text-xs font-bold text-te-white">
                      {child.id}
                    </span>
                    {childDoneCount > 0 ? (
                      <span className="font-num text-xs font-semibold text-good">
                        {childDoneCount} {ml.doneBadge}
                      </span>
                    ) : null}
                  </div>
                  <span className="text-xs font-semibold text-te-ink">
                    {entryDisplayTitle(child, docLang)}
                  </span>
                </PlainButton>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // R2: Step-Flow Archetype
  if (doc.archetype === "step-flow") {
    const totalSteps = doc.sections.length;
    const completedCount = doc.sections.filter((s) => completedForDoc.includes(s.id)).length;

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-base font-bold tracking-tight text-te-ink">{doc.title}</h2>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-te-muted">
              {ml.completedCount}:{" "}
              <span className="font-num font-bold text-te-ink">
                {completedCount}/{totalSteps}
              </span>
            </span>
            <SegmentedControl
              size="xs"
              variant="paper"
              value={viewMode}
              onValueChange={(next) => {
                if (next) setViewMode(next as LearnViewMode);
              }}
            >
              <SegmentedControlItem value="step">{ml.stepMode}</SegmentedControlItem>
              <SegmentedControlItem value="full">{ml.fullMode}</SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>

        {/* Step Pill Bar */}
        <div className="flex flex-wrap items-center gap-1 border-y border-te-line-soft py-2">
          {doc.sections.map((sec, idx) => {
            const isActive = viewMode === "step" && idx === boundedStepIndex;
            const isDone = completedForDoc.includes(sec.id);
            return (
              <PlainButton
                key={sec.id}
                type="button"
                aria-label={`${sec.heading}`}
                aria-current={isActive ? "step" : undefined}
                onClick={() => {
                  setViewMode("step");
                  setActiveStepIndex(idx);
                }}
                className={`inline-flex h-6 min-w-7 cursor-pointer items-center justify-center rounded-xs border px-1.5 font-num text-xs font-bold transition-colors ${
                  isActive
                    ? "border-te-ink bg-te-orange text-te-white"
                    : isDone
                      ? "border-good bg-good/15 text-te-ink"
                      : "border-line bg-te-white text-te-ink-2 hover:border-line-strong hover:text-te-ink"
                }`}
              >
                {sec.stepNumber ?? idx + 1}
              </PlainButton>
            );
          })}
        </div>

        {doc.introMarkdown ? (
          <GuideMarkdownView
            markdown={doc.introMarkdown}
            docPath={doc.docPath}
            onNavigateDoc={onNavigateDoc}
            onHoverControl={handleHoverControl}
            onClickControl={handleClickControl}
          />
        ) : null}

        {viewMode === "step" && activeSection ? (
          <div className="space-y-3 pt-1">
            <h3 className="m-0 text-sm font-bold text-te-ink">{activeSection.heading}</h3>

            <SectionDetailBody
              section={activeSection}
              docPath={doc.docPath}
              onNavigateDoc={onNavigateDoc}
              onHoverControl={handleHoverControl}
              onClickControl={handleClickControl}
            />

            <StepVerifyBar
              key={activeSection.id}
              section={activeSection}
              completed={completedForDoc.includes(activeSection.id)}
              onToggleCompleted={(force) => toggleStepCompleted(doc.id, activeSection.id, force)}
            />

            <div className="flex items-center justify-between gap-2 border-t border-te-line-soft pt-2">
              <Button
                size="sm"
                variant="default"
                disabled={boundedStepIndex <= 0}
                onClick={() => setActiveStepIndex(boundedStepIndex - 1)}
              >
                <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
                <span>{ml.prevStep}</span>
              </Button>
              <span className="font-num text-xs font-semibold text-te-muted">
                {boundedStepIndex + 1} / {totalSteps}
              </span>
              <Button
                size="sm"
                variant="primary"
                disabled={boundedStepIndex >= totalSteps - 1}
                onClick={() => setActiveStepIndex(boundedStepIndex + 1)}
              >
                <span>{ml.nextStep}</span>
                <ChevronRightIcon className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            {doc.sections.map((sec) => {
              const isDone = completedForDoc.includes(sec.id);
              return (
                <InstrumentSection
                  key={sec.id}
                  variant="flush"
                  index={sec.stepNumber !== null ? String(sec.stepNumber).padStart(2, "0") : undefined}
                  title={sec.heading.replace(/^\d+\.\s*/, "")}
                  actions={
                    <div className="flex items-center gap-1.5">
                      {sec.controls.length > 0 ? (
                        <Button
                          size="xs"
                          variant="ghost"
                          onMouseEnter={() => {
                            setHoveredHighlights(sec.controls);
                            setScreenPreview(sec.screenPreview ?? null);
                          }}
                          onMouseLeave={() => setHoveredHighlights(null)}
                          onClick={() => {
                            setBaseHighlights(sec.controls);
                            setScreenPreview(sec.screenPreview ?? null);
                          }}
                        >
                          {sec.controls.length}
                        </Button>
                      ) : null}
                      <Button
                        size="xs"
                        variant={isDone ? "default" : "outline"}
                        onClick={() => toggleStepCompleted(doc.id, sec.id)}
                      >
                        {isDone ? ml.doneBadge : ml.markDone}
                      </Button>
                    </div>
                  }
                >
                  <SectionDetailBody
                    section={sec}
                    docPath={doc.docPath}
                    onNavigateDoc={onNavigateDoc}
                    onHoverControl={handleHoverControl}
                    onClickControl={handleClickControl}
                  />
                </InstrumentSection>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // R3: Table-Ref Archetype
  if (doc.archetype === "table-ref") {
    return (
      <div className="space-y-3">
        <h2 className="m-0 text-base font-bold tracking-tight text-te-ink">{doc.title}</h2>
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-te-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={tableFilter}
            onChange={(ev) => setTableFilter(ev.currentTarget.value)}
            placeholder={ml.tableFilterPlaceholder}
            aria-label={ml.tableFilterPlaceholder}
            className="w-full pl-8"
          />
        </div>
        <p className="m-0 rounded-sm border border-line bg-te-plate px-2.5 py-1.5 text-xs text-te-ink-2">
          {doc.id === "14.2" ? ml.midiTableHint : ml.tableRowHighlightHint}
        </p>
        {doc.introMarkdown ? (
          <GuideMarkdownView
            markdown={doc.introMarkdown}
            docPath={doc.docPath}
            onNavigateDoc={onNavigateDoc}
            onHoverControl={handleHoverControl}
            onClickControl={handleClickControl}
            tableFilter={tableFilter}
            onTableRowClick={handleTableRowClick}
            noTableMatchesLabel={ml.noTableMatches}
          />
        ) : null}
        {doc.sections.map((sec) => (
          <InstrumentSection key={sec.id} variant="flush" title={sec.heading}>
            <SectionDetailBody
              section={sec}
              docPath={doc.docPath}
              onNavigateDoc={onNavigateDoc}
              onHoverControl={handleHoverControl}
              onClickControl={handleClickControl}
              tableFilter={tableFilter}
              onTableRowClick={handleTableRowClick}
            />
          </InstrumentSection>
        ))}
      </div>
    );
  }

  // R4: Topic-Cards Archetype
  if (doc.archetype === "topic-cards") {
    return (
      <div className="space-y-3">
        <h2 className="m-0 text-base font-bold tracking-tight text-te-ink">{doc.title}</h2>
        {doc.introMarkdown ? (
          <GuideMarkdownView
            markdown={doc.introMarkdown}
            docPath={doc.docPath}
            onNavigateDoc={onNavigateDoc}
            onHoverControl={handleHoverControl}
            onClickControl={handleClickControl}
          />
        ) : null}
        <div className="space-y-1">
          {doc.sections.map((sec) => (
            <InstrumentSection
              key={sec.id}
              variant="flush"
              title={sec.heading}
              actions={
                sec.controls.length > 0 ? (
                  <Button
                    size="xs"
                    variant="ghost"
                    onMouseEnter={() => setHoveredHighlights(sec.controls)}
                    onMouseLeave={() => setHoveredHighlights(null)}
                    onClick={() => setBaseHighlights(sec.controls)}
                  >
                    {sec.controls.length}
                  </Button>
                ) : null
              }
            >
              <SectionDetailBody
                section={sec}
                docPath={doc.docPath}
                onNavigateDoc={onNavigateDoc}
                onHoverControl={handleHoverControl}
                onClickControl={handleClickControl}
              />
            </InstrumentSection>
          ))}
        </div>
      </div>
    );
  }

  // R5: Simple-Note Archetype
  const fallbackControls =
    doc.introControls.length > 0 ? doc.introControls : (doc.sections[0]?.controls ?? []);

  return (
    <div className="space-y-3">
      <h2 className="m-0 text-base font-bold tracking-tight text-te-ink">{doc.title}</h2>
      {fallbackControls.length > 0 ? <ControlComboStrip controls={fallbackControls} /> : null}
      {doc.introMarkdown ? (
        <GuideMarkdownView
          markdown={doc.introMarkdown}
          docPath={doc.docPath}
          onNavigateDoc={onNavigateDoc}
          onHoverControl={handleHoverControl}
          onClickControl={handleClickControl}
        />
      ) : null}
      {doc.sections.map((sec) => (
        <InstrumentSection key={sec.id} variant="flush" title={sec.heading}>
          <SectionDetailBody
            section={sec}
            docPath={doc.docPath}
            onNavigateDoc={onNavigateDoc}
            onHoverControl={handleHoverControl}
            onClickControl={handleClickControl}
          />
        </InstrumentSection>
      ))}
    </div>
  );
}
