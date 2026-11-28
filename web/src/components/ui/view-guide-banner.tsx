import { BookOpenIcon, ChevronDownIcon, ChevronRightIcon, GraduationCapIcon } from "lucide-react";
import { useState } from "react";
import { PlainButton } from "@/components/ui/button";
import { useGuideStore } from "@/stores/guide-store";
import { useI18n } from "@/stores/i18n-store";
import type { ViewId } from "@/stores/layout-store";

export interface ViewGuideBannerProps {
  view: ViewId;
}

/**
 * Quiet collapsible guide strip at the top of each view in Beginner Mode.
 * Shows title + interactive drawer launch at rest; reveals 3-step checklist on click.
 */
export function ViewGuideBanner({ view }: ViewGuideBannerProps) {
  const { messages, isBeginner, setMode } = useI18n();
  const openGuide = useGuideStore((s) => s.openGuide);
  const [expanded, setExpanded] = useState(false);

  if (!isBeginner) return null;

  const guide = messages.guides.views[view];

  return (
    <aside
      data-slot="view-guide-banner"
      aria-label={guide.title}
      className="col-span-12 rounded-[3px] border border-te-ink/30 bg-paper-2/70 px-2.5 py-1 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PlainButton
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-te-ink-2 hover:text-te-ink cursor-pointer"
        >
          <span className="inline-flex items-center gap-1 rounded-[2px] bg-te-orange/85 px-1.5 py-0.5 text-[10px] font-bold text-te-ink">
            <BookOpenIcon className="size-2.5" aria-hidden="true" />
            {guide.title}
          </span>
          <span className="inline-flex items-center gap-0.5 text-[10px] text-te-muted">
            {messages.guides.stepsToggle}
            {expanded ? (
              <ChevronDownIcon className="size-3" aria-hidden="true" />
            ) : (
              <ChevronRightIcon className="size-3" aria-hidden="true" />
            )}
          </span>
        </PlainButton>

        <div className="flex shrink-0 items-center gap-1.5">
          <PlainButton
            type="button"
            onClick={() => openGuide("lessons")}
            className="inline-flex items-center gap-1 rounded-[2px] border border-te-ink/50 bg-paper px-2 py-0.5 font-mono text-[10px] font-semibold text-te-ink hover:border-te-ink hover:bg-te-orange/20 cursor-pointer"
          >
            <GraduationCapIcon className="size-3 text-te-orange" aria-hidden="true" />
            {messages.guides.openGuideBtn}
          </PlainButton>

          <PlainButton
            type="button"
            onClick={() => setMode("pro")}
            className="rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] text-te-muted hover:text-te-ink cursor-pointer"
          >
            {messages.guides.switchToPro}
          </PlainButton>
        </div>
      </div>

      {expanded ? (
        <ol className="m-0 mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-te-ink/15 pt-1.5 pl-0 list-none">
          {guide.steps.map((item) => (
            <li key={item.step} className="flex items-baseline gap-1.5 text-[11px] text-te-ink-2">
              <span className="font-num font-mono text-[10px] font-bold text-te-orange">{item.step}</span>
              <span>{item.text}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </aside>
  );
}
