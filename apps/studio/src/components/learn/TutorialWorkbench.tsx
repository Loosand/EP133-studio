import { Button, PlainButton } from "@ep133/ui/button";
import { Input } from "@ep133/ui/input";
import { SegmentedControl, SegmentedControlItem } from "@ep133/ui/segmented-control";
import { StatusPill } from "@ep133/ui/status-pill";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  ListIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LearnHardwareStatusBar } from "@/components/learn/LearnHardwareStatusBar";
import { TutorialArchetypeRenderer } from "@/components/learn/TutorialArchetypeRenderer";
import { BUILTIN_GUIDE_CATALOG, getBuiltInTutorialMarkdown } from "@/domain/learn/builtin-curriculum";
import { getChapterOverlay } from "@/domain/learn/chapter-overlays";
import { compileTutorialDocument } from "@/domain/learn/compiler";
import { fetchGuideCatalog, fetchGuideMarkdown } from "@/domain/learn/guide-client";
import type { GuideCatalogEntry } from "@/domain/learn/types";
import { useI18n } from "@/stores/i18n-store";
import { type LearnDocLang, useLearnStore } from "@/stores/learn-store";

type TutorialSourceMode = "official-local" | "built-in";

const QUICK_START_IDS = ["7.1", "7.2", "4", "3"] as const;

function entryDisplayTitle(entry: GuideCatalogEntry, lang: "zh-CN" | "en"): string {
  return lang === "zh-CN" ? entry.zhTitle || entry.title : entry.title;
}

export function TutorialWorkbench() {
  const { messages } = useI18n();
  const ml = messages.learn;

  const selectedId = useLearnStore((s) => s.selectedId);
  const docLang = useLearnStore((s) => s.docLang);
  const selectChapter = useLearnStore((s) => s.selectChapter);
  const setDocLang = useLearnStore((s) => s.setDocLang);
  const setAvailableChapterIds = useLearnStore((s) => s.setAvailableChapterIds);

  const [localCatalog, setLocalCatalog] = useState<GuideCatalogEntry[] | null>(null);
  const [sourceMode, setSourceMode] = useState<TutorialSourceMode | null>(null);
  const [tocOpen, setTocOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const scrollPaneRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await fetchGuideCatalog();
      if (cancelled) return;
      if (data) {
        setLocalCatalog(data);
        setSourceMode("official-local");
      } else {
        setLocalCatalog(null);
        setSourceMode("built-in");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const catalog = useMemo(() => {
    if (sourceMode === "official-local" && localCatalog) {
      return localCatalog;
    }
    return BUILTIN_GUIDE_CATALOG;
  }, [sourceMode, localCatalog]);

  useEffect(() => {
    if (!sourceMode) return;
    setAvailableChapterIds(catalog.map((entry) => entry.id));
    const currentId = useLearnStore.getState().selectedId;
    if (!catalog.some((entry) => entry.id === currentId)) {
      const fallback = catalog.find((entry) => entry.id === "7.1") ?? catalog[0];
      if (fallback) selectChapter(fallback.id);
    }
  }, [sourceMode, catalog, selectChapter, setAvailableChapterIds]);

  const activeIndex = useMemo(() => {
    if (catalog.length === 0) return -1;
    const idx = catalog.findIndex((e) => e.id === selectedId);
    return Math.max(idx, 0);
  }, [catalog, selectedId]);

  const activeEntry = activeIndex >= 0 ? catalog[activeIndex] : undefined;
  const activeDocPath = activeEntry ? (docLang === "zh-CN" ? activeEntry.zhPath : activeEntry.path) : "";

  useEffect(() => {
    if (!sourceMode || !activeDocPath) return;
    let cancelled = false;

    if (sourceMode === "built-in") {
      const builtInText = getBuiltInTutorialMarkdown(activeDocPath);
      if (builtInText === null) {
        setDocError(`Missing built-in lesson: ${activeDocPath}`);
        setDocLoading(false);
        return;
      }
      setDocError(null);
      setMarkdown(builtInText);
      setDocLoading(false);
      if (scrollPaneRef.current) {
        scrollPaneRef.current.scrollTop = 0;
      }
      return;
    }

    setDocLoading(true);
    setDocError(null);

    (async () => {
      const text = await fetchGuideMarkdown(activeDocPath);
      if (cancelled) return;
      if (text === null) {
        setDocError(`Failed to load ${activeDocPath}`);
        setDocLoading(false);
        return;
      }
      setMarkdown(text);
      setDocLoading(false);
      if (scrollPaneRef.current) {
        scrollPaneRef.current.scrollTop = 0;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sourceMode, activeDocPath]);

  const selectEntry = useCallback(
    (id: string) => {
      selectChapter(id);
      setTocOpen(false);
    },
    [selectChapter],
  );

  const handleNavigateDoc = useCallback(
    (resolvedRelPath: string) => {
      const normalized = resolvedRelPath.replace(/^\/+/, "");
      const match = catalog.find((e) => e.zhPath === normalized || e.path === normalized);
      if (match) {
        selectEntry(match.id);
      }
    },
    [catalog, selectEntry],
  );

  const activeChildren = useMemo(() => {
    if (!activeEntry) return [];
    return catalog.filter((entry) => entry.parent === activeEntry.id);
  }, [catalog, activeEntry]);

  const compiledDoc = useMemo(() => {
    if (!activeEntry) return null;
    return compileTutorialDocument(
      markdown,
      activeEntry,
      activeChildren,
      getChapterOverlay(activeEntry.id),
      activeDocPath,
    );
  }, [markdown, activeEntry, activeChildren, activeDocPath]);

  const quickStartEntries = useMemo(
    () =>
      QUICK_START_IDS.map((id) => catalog.find((e) => e.id === id)).filter(
        (entry): entry is GuideCatalogEntry => Boolean(entry),
      ),
    [catalog],
  );

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const topLevel = catalog.filter((e) => !e.parent);
    if (!q) {
      return topLevel.map((parent) => ({
        parent,
        children: catalog.filter((c) => c.parent === parent.id),
      }));
    }
    const matchesQuery = (e: GuideCatalogEntry) =>
      e.id.toLowerCase().includes(q) ||
      e.title.toLowerCase().includes(q) ||
      (e.zhTitle?.toLowerCase().includes(q) ?? false);

    return topLevel
      .map((parent) => {
        const children = catalog.filter((c) => c.parent === parent.id);
        const parentMatches = matchesQuery(parent);
        const matchingChildren = parentMatches ? children : children.filter(matchesQuery);
        if (!parentMatches && matchingChildren.length === 0) return null;
        return { parent, children: matchingChildren };
      })
      .filter((group): group is { parent: GuideCatalogEntry; children: GuideCatalogEntry[] } =>
        Boolean(group),
      );
  }, [catalog, searchQuery]);

  if (sourceMode === null) {
    return (
      <div className="flex flex-1 items-center justify-center font-mono text-xs text-te-muted">
        {ml.loading}
      </div>
    );
  }

  const prevEntry = activeIndex > 0 ? catalog[activeIndex - 1] : undefined;
  const nextEntry =
    activeIndex >= 0 && activeIndex < catalog.length - 1 ? catalog[activeIndex + 1] : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-te-line-soft pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            size="sm"
            variant={tocOpen ? "primary" : "default"}
            onClick={() => setTocOpen((prev) => !prev)}
            aria-expanded={tocOpen}
          >
            {tocOpen ? (
              <XIcon className="size-3.5" aria-hidden="true" />
            ) : (
              <ListIcon className="size-3.5" aria-hidden="true" />
            )}
            <span>{ml.tocToggle}</span>
          </Button>
          {activeEntry ? (
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 rounded-xs bg-te-ink px-1.5 py-0.5 font-num text-xs font-bold text-te-white">
                {activeEntry.id}
              </span>
              <span className="truncate font-mono text-xs font-bold text-te-ink">
                {entryDisplayTitle(activeEntry, docLang)}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {compiledDoc ? <StatusPill tone="neutral" label={ml.archetypes[compiledDoc.archetype]} /> : null}
          <SegmentedControl
            size="xs"
            variant="dark"
            value={docLang}
            onValueChange={(next) => {
              if (next) setDocLang(next as LearnDocLang);
            }}
          >
            <SegmentedControlItem value="zh-CN">中文</SegmentedControlItem>
            <SegmentedControlItem value="en">EN</SegmentedControlItem>
          </SegmentedControl>
        </div>
      </div>

      {/* Live USB / Simulator Status Strip */}
      <LearnHardwareStatusBar />

      {/* Quick Start Pills */}
      {quickStartEntries.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-te-muted">
            {ml.quickStartLabel}
          </span>
          {quickStartEntries.map((entry) => {
            const active = entry.id === activeEntry?.id;
            return (
              <Button
                key={entry.id}
                size="xs"
                variant={active ? "primary" : "default"}
                onClick={() => selectEntry(entry.id)}
              >
                {entry.id} {entryDisplayTitle(entry, docLang)}
              </Button>
            );
          })}
        </div>
      ) : null}

      {/* Inline Collapsible TOC Panel */}
      {tocOpen ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 rounded-sm border border-line bg-te-plate p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold text-te-ink">
              {sourceMode === "official-local" ? ml.tocTitle : ml.builtInTocTitle} ({catalog.length}{" "}
              {ml.chapterCount})
            </span>
            {localCatalog ? (
              <SegmentedControl
                size="xs"
                variant="paper"
                value={sourceMode}
                onValueChange={(next) => {
                  if (next) setSourceMode(next as TutorialSourceMode);
                }}
              >
                <SegmentedControlItem value="official-local">{ml.sourceOfficial}</SegmentedControlItem>
                <SegmentedControlItem value="built-in">{ml.sourceBuiltIn}</SegmentedControlItem>
              </SegmentedControl>
            ) : null}
          </div>
          <div className="relative">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-te-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(ev) => setSearchQuery(ev.currentTarget.value)}
              placeholder={ml.searchPlaceholder}
              aria-label={ml.searchPlaceholder}
              className="w-full pl-8"
            />
          </div>
          <div className="thin-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
            {filteredSections.length === 0 ? (
              <p className="py-4 text-center font-mono text-xs text-te-muted">{ml.noMatches}</p>
            ) : (
              filteredSections.map(({ parent, children }) => {
                const parentActive = parent.id === activeEntry?.id;
                return (
                  <div key={parent.id} className="space-y-0.5">
                    <PlainButton
                      type="button"
                      onClick={() => selectEntry(parent.id)}
                      className={`flex w-full cursor-pointer items-center gap-2 rounded-xs px-2 py-1 text-left font-mono text-xs font-bold transition-colors ${
                        parentActive ? "bg-te-orange text-te-white" : "text-te-ink hover:bg-paper"
                      }`}
                    >
                      <span className="min-w-8 font-num text-xs opacity-75">{parent.id}</span>
                      <span className="truncate">{entryDisplayTitle(parent, docLang)}</span>
                    </PlainButton>
                    {children.length > 0 ? (
                      <div className="ml-4 space-y-0.5 border-l border-line pl-2">
                        {children.map((child) => {
                          const childActive = child.id === activeEntry?.id;
                          return (
                            <PlainButton
                              key={child.id}
                              type="button"
                              onClick={() => selectEntry(child.id)}
                              className={`flex w-full cursor-pointer items-center gap-2 rounded-xs px-2 py-0.5 text-left font-mono text-xs transition-colors ${
                                childActive
                                  ? "bg-te-ink font-semibold text-te-white"
                                  : "text-te-ink-2 hover:bg-paper hover:text-te-ink"
                              }`}
                            >
                              <span className="min-w-8 font-num text-xs opacity-75">{child.id}</span>
                              <span className="truncate">{entryDisplayTitle(child, docLang)}</span>
                            </PlainButton>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* Scrollable Guide Document Area */
        <div ref={scrollPaneRef} className="thin-scroll min-h-0 flex-1 overflow-y-auto pr-1.5">
          {docLoading ? (
            <p className="py-6 font-mono text-xs text-te-muted">{ml.loading}</p>
          ) : docError ? (
            <p className="py-4 font-mono text-xs text-te-red">{docError}</p>
          ) : compiledDoc ? (
            <TutorialArchetypeRenderer
              key={compiledDoc.id}
              doc={compiledDoc}
              docLang={docLang}
              onSelectChapter={selectEntry}
              onNavigateDoc={handleNavigateDoc}
            />
          ) : null}
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-te-line-soft pt-2">
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="default"
            disabled={!prevEntry}
            onClick={() => {
              if (prevEntry) selectEntry(prevEntry.id);
            }}
          >
            <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
            <span>{ml.prevChapter}</span>
          </Button>
          <Button
            size="sm"
            variant="default"
            disabled={!nextEntry}
            onClick={() => {
              if (nextEntry) selectEntry(nextEntry.id);
            }}
          >
            <span>{ml.nextChapter}</span>
            <ChevronRightIcon className="size-3.5" aria-hidden="true" />
          </Button>
        </div>

        {activeEntry?.source ? (
          <a
            href={activeEntry.source}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-te-muted hover:text-te-orange"
          >
            <span>{ml.officialSource}</span>
            <ExternalLinkIcon className="size-3" aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </div>
  );
}
