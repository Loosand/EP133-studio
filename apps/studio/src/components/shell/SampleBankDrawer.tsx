import { GROUPS, type GroupId, PAD_KEYS } from "@ep133/core/device";
import { Button, PlainButton } from "@ep133/ui/button";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ep133/ui/drawer";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ep133/ui/menu";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  PlayIcon,
  RotateCcwIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SAMPLE_CATEGORIES, type SampleCategory } from "@/audio/sample-catalog";
import { useI18n } from "@/stores/i18n-store";
import { useSampleBankStore } from "@/stores/sample-bank-store";
import { useStudioStore } from "@/stores/studio-store";

function useIsDesktopRail(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(min-width: 1024px)").matches
      : false,
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

export function SampleBankBody({
  docked = false,
  embedded = false,
}: {
  docked?: boolean;
  embedded?: boolean;
}) {
  const { locale, messages } = useI18n();
  const isZh = locale === "zh-CN";

  const setOpen = useSampleBankStore((s) => s.setOpen);
  const ensureLoaded = useSampleBankStore((s) => s.ensureLoaded);
  const catalog = useSampleBankStore((s) => s.catalog);
  const loading = useSampleBankStore((s) => s.loading);
  const activeKitId = useSampleBankStore((s) => s.activeKitId);
  const padOverrides = useSampleBankStore((s) => s.padOverrides);
  const selectedPad = useSampleBankStore((s) => s.selectedPad);
  const search = useSampleBankStore((s) => s.search);
  const category = useSampleBankStore((s) => s.category);

  const selectKit = useSampleBankStore((s) => s.selectKit);
  const setSelectedPad = useSampleBankStore((s) => s.setSelectedPad);
  const assignPadSample = useSampleBankStore((s) => s.assignPadSample);
  const clearPadOverride = useSampleBankStore((s) => s.clearPadOverride);
  const resetPadOverrides = useSampleBankStore((s) => s.resetPadOverrides);
  const auditionSample = useSampleBankStore((s) => s.auditionSample);
  const setSearch = useSampleBankStore((s) => s.setSearch);
  const setCategory = useSampleBankStore((s) => s.setCategory);

  const [group, setGroup] = useState<GroupId>("A");
  const [padPickerOpen, setPadPickerOpen] = useState(embedded);

  useEffect(() => {
    void ensureLoaded();
  }, [ensureLoaded]);

  const samplesById = useMemo(() => {
    const map = new Map<string, NonNullable<typeof catalog>["samples"][number]>();
    if (catalog) {
      for (const sample of catalog.samples) {
        map.set(sample.id, sample);
      }
    }
    return map;
  }, [catalog]);

  const activeKit = useMemo(() => {
    if (!catalog || catalog.kits.length === 0) return null;
    return catalog.kits.find((k) => k.id === activeKitId) ?? catalog.kits[0] ?? null;
  }, [catalog, activeKitId]);

  const activePadSampleId = padOverrides[selectedPad] ?? activeKit?.pads[selectedPad] ?? null;
  const activePadSample = activePadSampleId ? samplesById.get(activePadSampleId) : null;
  const overrideCount = Object.keys(padOverrides).length;

  const filteredSamples = useMemo(() => {
    if (!catalog) return [];
    const query = search.trim().toLowerCase();
    return catalog.samples.filter((sample) => {
      if (category !== "all" && sample.category !== category) return false;
      if (!query) return true;
      return (
        sample.name.toLowerCase().includes(query) ||
        sample.source.toLowerCase().includes(query) ||
        sample.tags.some((t) => t.toLowerCase().includes(query))
      );
    });
  }, [catalog, category, search]);

  const categoryLabels: Record<"all" | SampleCategory, string> = {
    all: messages.sampleBank.categories.all,
    kicks: messages.sampleBank.categories.kicks,
    snares: messages.sampleBank.categories.snares,
    hats: messages.sampleBank.categories.hats,
    toms: messages.sampleBank.categories.toms,
    percussion: messages.sampleBank.categories.percussion,
    bass: messages.sampleBank.categories.bass,
    keys: messages.sampleBank.categories.keys,
    winds_strings: messages.sampleBank.categories.winds_strings,
    fx: messages.sampleBank.categories.fx,
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {embedded ? null : (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-te-ink/15 bg-paper-2/80 px-3 py-2">
          <div className="min-w-0">
            {docked ? (
              <>
                <h2 className="truncate font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-te-ink">
                  {messages.sampleBank.title}
                </h2>
                <p className="truncate font-mono text-[10px] text-te-muted">
                  {catalog
                    ? `${catalog.samples.length} ${messages.sampleBank.samplesCount}`
                    : messages.sampleBank.subtitle}
                </p>
              </>
            ) : (
              <>
                <DrawerTitle>{messages.sampleBank.title}</DrawerTitle>
                <DrawerDescription>
                  {messages.sampleBank.subtitle}
                  {catalog ? ` · ${catalog.samples.length} ${messages.sampleBank.samplesCount}` : ""}
                </DrawerDescription>
              </>
            )}
          </div>
          {docked ? (
            <PlainButton
              type="button"
              onClick={() => setOpen(false)}
              aria-label={messages.sampleBank.closeAria}
              className="rounded-[3px] border border-te-ink/20 bg-paper p-1 text-te-ink hover:border-te-ink cursor-pointer"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </PlainButton>
          ) : (
            <DrawerClose aria-label={messages.sampleBank.closeAria}>
              <XIcon className="size-3.5" aria-hidden="true" />
            </DrawerClose>
          )}
        </div>
      )}

      {loading && !catalog ? (
        <p className="py-8 text-center font-mono text-xs text-te-muted">{messages.sampleBank.loading}</p>
      ) : !catalog ? (
        <p className="py-8 text-center font-mono text-xs text-te-red">{messages.sampleBank.unavailable}</p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Pinned Compact Controls */}
          <div className="shrink-0 space-y-2 border-b border-te-ink/12 p-2.5 text-xs">
            {/* 1. Compact Kit Selector Dropdown */}
            <div className="flex items-center gap-1.5">
              <Menu>
                <MenuTrigger className="w-full justify-between border-te-ink/25 bg-paper px-2.5 py-1.5">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="inline-block size-2 shrink-0 rounded-full bg-te-orange" />
                    <span className="truncate font-mono text-[11px] font-bold text-te-ink">
                      {activeKit ? (isZh ? activeKit.nameZh : activeKit.name) : "—"}
                    </span>
                  </span>
                  <ChevronDownIcon className="size-3.5 shrink-0 text-te-muted" aria-hidden="true" />
                </MenuTrigger>
                <MenuContent align="start" className="w-[280px]">
                  {catalog.kits.map((kit) => {
                    const active = kit.id === activeKit?.id;
                    return (
                      <MenuItem key={kit.id} onSelect={() => selectKit(kit.id)}>
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-[11px] font-bold text-te-ink">
                            {isZh ? kit.nameZh : kit.name}
                          </div>
                          <div className="truncate text-[10px] text-te-muted">
                            {isZh ? kit.descriptionZh : kit.description}
                          </div>
                        </div>
                        {active ? (
                          <CheckIcon className="size-3.5 shrink-0 text-te-orange" aria-hidden="true" />
                        ) : null}
                      </MenuItem>
                    );
                  })}
                </MenuContent>
              </Menu>
            </div>

            {/* 2. Collapsible Target Pad Strip */}
            <div className="rounded-[4px] border border-te-ink/20 bg-paper-2/70 px-2 py-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <PlainButton
                  type="button"
                  onClick={() => setPadPickerOpen((v) => !v)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                >
                  <span className="rounded-[2px] bg-te-orange px-1.5 py-0.5 font-mono text-[10px] font-bold text-te-ink">
                    {selectedPad}
                  </span>
                  <span className="truncate font-mono text-[11px] font-semibold text-te-ink">
                    {activePadSample?.name ?? activePadSampleId ?? "—"}
                  </span>
                  {padPickerOpen ? (
                    <ChevronUpIcon className="size-3.5 shrink-0 text-te-muted" aria-hidden="true" />
                  ) : (
                    <ChevronDownIcon className="size-3.5 shrink-0 text-te-muted" aria-hidden="true" />
                  )}
                </PlainButton>

                <div className="flex shrink-0 items-center gap-1">
                  {activePadSampleId ? (
                    <Button
                      size="xs"
                      variant="default"
                      onClick={() => auditionSample(activePadSampleId)}
                      aria-label={`${messages.sampleBank.audition} ${selectedPad}`}
                    >
                      <PlayIcon className="size-3" aria-hidden="true" />
                    </Button>
                  ) : null}
                  {padOverrides[selectedPad] ? (
                    <Button size="xs" variant="default" onClick={() => clearPadOverride(selectedPad)}>
                      {messages.sampleBank.revertPad}
                    </Button>
                  ) : null}
                  {overrideCount > 0 ? (
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={resetPadOverrides}
                      title={`${messages.sampleBank.resetOverrides} (${overrideCount})`}
                      aria-label={messages.sampleBank.resetOverrides}
                    >
                      <RotateCcwIcon className="size-3" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              </div>

              {padPickerOpen ? (
                <div className="mt-2 space-y-1.5 border-t border-te-ink/10 pt-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.06em] text-te-muted">
                      {messages.sampleBank.assignToPad}
                    </span>
                    <div className="flex items-center gap-1">
                      {GROUPS.map((g) => (
                        <PlainButton
                          key={g}
                          type="button"
                          onClick={() => {
                            setGroup(g);
                            setSelectedPad(`${g}.`);
                          }}
                          className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                            group === g
                              ? "border-te-ink bg-te-ink text-paper"
                              : "border-te-ink/25 bg-paper text-te-ink hover:border-te-ink"
                          }`}
                        >
                          {g}
                        </PlainButton>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {PAD_KEYS.map((key) => {
                      const label = `${group}${key}`;
                      const selected = selectedPad === label;
                      const isOverridden = Boolean(padOverrides[label]);
                      return (
                        <PlainButton
                          key={label}
                          type="button"
                          onClick={() => setSelectedPad(label)}
                          className={`flex items-center justify-center gap-0.5 rounded-[2px] border px-1 py-1 font-mono text-[10px] font-semibold cursor-pointer ${
                            selected
                              ? "border-te-ink bg-te-orange text-te-ink"
                              : isOverridden
                                ? "border-te-blue bg-paper text-te-ink"
                                : "border-te-ink/25 bg-paper text-te-ink-2 hover:border-te-ink"
                          }`}
                        >
                          <span>{label}</span>
                          {isOverridden ? (
                            <span className="size-1.5 rounded-full bg-te-blue" aria-hidden="true" />
                          ) : null}
                        </PlainButton>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* 3. Search & Category Chips */}
            <div className="relative">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-te-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={messages.sampleBank.searchPlaceholder}
                className="w-full rounded-[4px] border border-te-ink/25 bg-white py-1.5 pr-3 pl-8 font-mono text-[11px] text-te-ink placeholder:text-te-muted focus:border-te-ink focus:outline-none focus:ring-1 focus:ring-te-orange"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(["all", ...SAMPLE_CATEGORIES] as const).map((cat) => {
                const active = category === cat;
                return (
                  <PlainButton
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase cursor-pointer ${
                      active
                        ? "border-te-ink bg-te-ink text-paper"
                        : "border-te-ink/20 bg-paper text-te-ink-2 hover:border-te-ink/50"
                    }`}
                  >
                    {categoryLabels[cat]}
                  </PlainButton>
                );
              })}
            </div>
          </div>

          {/* 4. Dedicated Scrollable 222-Sample List */}
          <div className="thin-scroll flex-1 min-h-0 overflow-y-auto px-2.5 py-2">
            <div className="mb-1.5 font-mono text-[10px] text-te-muted">
              {filteredSamples.length} / {catalog.samples.length} {messages.sampleBank.samplesCount}
            </div>
            {filteredSamples.length === 0 ? (
              <p className="rounded-[3px] border border-dashed border-paper-3 p-4 text-center font-mono text-xs text-te-muted">
                {messages.sampleBank.noMatches}
              </p>
            ) : (
              <ul
                className={
                  embedded ? "grid grid-cols-1 gap-1.5 md:grid-cols-2 xl:grid-cols-3" : "flex flex-col gap-1"
                }
              >
                {filteredSamples.map((sample) => {
                  const assigned = activePadSampleId === sample.id;
                  return (
                    <li
                      key={sample.id}
                      className={`flex items-center justify-between gap-1.5 rounded-[4px] border px-2 py-1.5 transition-colors ${
                        assigned
                          ? "border-te-orange bg-te-orange-soft"
                          : "border-te-ink/12 bg-white/90 hover:border-te-ink/35"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="truncate font-mono text-[11px] font-semibold text-te-ink">
                            {sample.name}
                          </span>
                          <span className="shrink-0 rounded-[2px] border border-te-ink/20 bg-paper-2 px-1 font-mono text-[8.5px] font-bold uppercase text-te-ink-2">
                            {sample.license}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono text-[9.5px] text-te-muted">
                          <span className="truncate">{sample.source}</span>
                          <span>·</span>
                          <span>{sample.duration.toFixed(2)}s</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="xs"
                          variant="default"
                          onClick={() => auditionSample(sample.id)}
                          aria-label={`${messages.sampleBank.audition} ${sample.name}`}
                        >
                          <PlayIcon className="size-3" aria-hidden="true" />
                        </Button>
                        <Button
                          size="xs"
                          variant={assigned ? "primary" : "dark"}
                          onClick={() => assignPadSample(selectedPad, sample.id)}
                        >
                          {assigned ? messages.sampleBank.assigned : `→ ${selectedPad}`}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function SampleBankDrawer() {
  const { messages } = useI18n();
  const view = useStudioStore((s) => s.view);
  const open = useSampleBankStore((s) => s.open);
  const setOpen = useSampleBankStore((s) => s.setOpen);
  const ensureLoaded = useSampleBankStore((s) => s.ensureLoaded);
  const isDesktop = useIsDesktopRail();

  useEffect(() => {
    if (open && view === "beat") {
      void ensureLoaded();
    }
  }, [open, view, ensureLoaded]);

  if (!open || view !== "beat") return null;

  if (isDesktop) {
    return (
      <aside
        data-slot="sample-bank-rail"
        aria-label={messages.sampleBank.title}
        className="flex w-[304px] shrink-0 flex-col border-l border-te-ink/20 bg-paper min-h-0"
      >
        <SampleBankBody docked />
      </aside>
    );
  }

  return (
    <Drawer open={open} onOpenChange={setOpen} side="right">
      <DrawerBackdrop />
      <DrawerContent aria-label={messages.sampleBank.title} className="sm:max-w-[420px]">
        <SampleBankBody docked={false} />
      </DrawerContent>
    </Drawer>
  );
}
