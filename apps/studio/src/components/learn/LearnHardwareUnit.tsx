import { PlainButton } from "@ep133/ui/button";
import { ComboDiagram, type ComboStep, type KeycapBadgeProps } from "@ep133/ui/keycap-badge";
import { StatusPill } from "@ep133/ui/status-pill";
import { Toggle } from "@ep133/ui/toggle";
import { CrosshairIcon, XIcon } from "lucide-react";
import { Ep133Unit } from "@/components/beat/Ep133Unit";
import { CONTROL_LABELS, formatControlGuideText } from "@/domain/learn/control-registry";
import type { ControlHighlight, HardwareControlId } from "@/domain/learn/types";
import { useI18n } from "@/stores/i18n-store";
import { useLearnStore } from "@/stores/learn-store";

function inferKeyTone(id: HardwareControlId): KeycapBadgeProps["tone"] {
  if (id === "RECORD" || id === "SAMPLE" || id === "FX" || id === "PAD_ENTER") return "orange";
  if (
    id === "SOUND" ||
    id === "MAIN" ||
    id === "TEMPO" ||
    id === "KEYS" ||
    id === "FADER" ||
    id === "FADER_SLIDER" ||
    id === "TIMING" ||
    id.startsWith("PAD_")
  ) {
    return "ink";
  }
  if (
    id === "SHIFT" ||
    id === "PLAY" ||
    id === "GROUP_A" ||
    id === "GROUP_B" ||
    id === "GROUP_C" ||
    id === "GROUP_D"
  ) {
    return "grey";
  }
  return "chassis";
}

export function highlightsToComboSteps(
  highlights: readonly ControlHighlight[],
  onClickControl?: (id: HardwareControlId) => void,
): ComboStep[] {
  const steps: ComboStep[] = [];
  highlights.forEach((hl, idx) => {
    if (idx > 0) {
      steps.push({ type: "op", symbol: "+" });
    }
    if (hl.id === "KNOB_X" || hl.id === "KNOB_Y" || hl.id === "VOLUME") {
      steps.push({
        type: "knob",
        label: hl.id === "KNOB_X" ? "X" : hl.id === "KNOB_Y" ? "Y" : "VOL",
        direction: "both",
      });
      return;
    }
    steps.push({
      type: "key",
      label: hl.label ?? CONTROL_LABELS[hl.id],
      tone: inferKeyTone(hl.id),
      gesture: hl.intent === "hold" ? "hold" : undefined,
      active: hl.intent === "verified",
      onClick: onClickControl ? () => onClickControl(hl.id) : undefined,
    });
  });
  return steps;
}

export function LearnHardwareUnit() {
  const { locale, messages } = useI18n();
  const ml = messages.learn;

  const baseHighlights = useLearnStore((s) => s.baseHighlights);
  const hoveredHighlights = useLearnStore((s) => s.hoveredHighlights);
  const screenPreview = useLearnStore((s) => s.screenPreview);
  const reverseLookup = useLearnStore((s) => s.reverseLookup);
  const reverseLookupNotice = useLearnStore((s) => s.reverseLookupNotice);
  const toggleReverseLookup = useLearnStore((s) => s.toggleReverseLookup);
  const handleHardwareControlClick = useLearnStore((s) => s.handleHardwareControlClick);
  const emitVirtualControl = useLearnStore((s) => s.emitVirtualControl);
  const clearReverseLookupNotice = useLearnStore((s) => s.clearReverseLookupNotice);

  const activeHighlights = hoveredHighlights ?? baseHighlights;
  const comboSteps = highlightsToComboSteps(activeHighlights);
  const guideSummary = formatControlGuideText(activeHighlights, locale === "zh-CN" ? "zh-CN" : "en");

  const handleControlClick = (controlId: HardwareControlId) => {
    if (reverseLookup) {
      handleHardwareControlClick(controlId);
    } else {
      emitVirtualControl(controlId);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {/* Top Reverse Lookup Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-te-line-soft pb-2">
        <Toggle
          pressed={reverseLookup}
          onPressedChange={() => toggleReverseLookup()}
          variant="accent"
          size="sm"
          aria-label={ml.reverseLookup}
        >
          <CrosshairIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{ml.reverseLookup}</span>
        </Toggle>

        {reverseLookupNotice ? (
          <div className="flex items-center gap-1">
            <StatusPill
              tone="hardware"
              label={`${CONTROL_LABELS[reverseLookupNotice.controlId]} · ${ml.reverseLookupJumped} ${reverseLookupNotice.chapterId}`}
            />
            <PlainButton
              type="button"
              aria-label={ml.dismissNotice}
              onClick={() => clearReverseLookupNotice()}
              className="inline-flex size-5 items-center justify-center rounded-xs text-te-muted hover:bg-paper-2 hover:text-te-ink cursor-pointer"
            >
              <XIcon className="size-3" aria-hidden="true" />
            </PlainButton>
          </div>
        ) : reverseLookup ? (
          <span className="font-sans text-xs text-te-muted">{ml.reverseLookupHint}</span>
        ) : null}
      </div>

      {/* Centered 1:1 Hardware Surface */}
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-1">
        <div className="mx-auto w-full max-w-md">
          <Ep133Unit
            tutorialMode
            tutorialHighlights={activeHighlights}
            tutorialScreenPreview={screenPreview}
            reverseLookupActive={reverseLookup}
            onTutorialControlClick={handleControlClick}
          />
        </div>
      </div>

      {/* Bottom Combo Capsule */}
      {comboSteps.length > 0 ? (
        <div data-slot="learn-combo-guide" className="border-t border-te-line-soft pt-2">
          <ComboDiagram steps={comboSteps} caption={guideSummary} />
        </div>
      ) : null}
    </div>
  );
}
