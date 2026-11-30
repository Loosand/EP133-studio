import { Tabs, TabsIndicator, TabsList, TabsTab } from "@ep133/ui/tabs";
import type * as React from "react";
import { useState } from "react";
import { SampleBankBody } from "@/components/shell/SampleBankDrawer";
import { ModuleCard } from "@/components/ui/module-card";
import { useI18n } from "@/stores/i18n-store";
import { MODULE_CATALOG, type ModuleId, useLayoutStore, type ViewId } from "@/stores/layout-store";

export interface ViewLayoutProps {
  view: ViewId;
  renderModule: (id: ModuleId) => React.ReactNode;
}

type SoundsSubTab = "studio" | "bank" | "packs";

export function ViewLayout({ view, renderModule }: ViewLayoutProps) {
  const { messages } = useI18n();
  const editing = useLayoutStore((s) => s.editing);
  const viewState = useLayoutStore((s) => s.views[view]);
  const moveModule = useLayoutStore((s) => s.moveModule);
  const setModuleSpan = useLayoutStore((s) => s.setModuleSpan);
  const toggleCollapse = useLayoutStore((s) => s.toggleCollapse);
  const hideModule = useLayoutStore((s) => s.hideModule);

  const [soundsTab, setSoundsTab] = useState<SoundsSubTab>("studio");

  const visibleIds = viewState.order.filter((id) => !viewState.hidden.includes(id));

  const renderCard = (
    id: ModuleId,
    extra?: { unconstrained?: boolean; className?: string; bodyClassName?: string },
  ) => {
    const idx = visibleIds.indexOf(id);
    if (idx === -1) return null;
    const meta = MODULE_CATALOG[id];
    const localized = messages.modules[id];
    const span = viewState.spans[id] ?? meta.defaultSpan;
    const collapsed = Boolean(viewState.collapsed[id]);

    return (
      <ModuleCard
        key={id}
        id={id}
        index={meta.index}
        title={localized.title}
        subtitle={localized.subtitle}
        span={span}
        collapsed={collapsed}
        editing={editing}
        canMoveUp={idx > 0}
        canMoveDown={idx < visibleIds.length - 1}
        unconstrained={extra?.unconstrained}
        className={extra?.className}
        bodyClassName={extra?.bodyClassName}
        onMove={(dir) => moveModule(view, id, dir)}
        onSpanChange={(nextSpan) => setModuleSpan(view, id, nextSpan)}
        onToggleCollapse={() => toggleCollapse(view, id)}
        onHide={() => hideModule(view, id)}
      >
        {renderModule(id)}
      </ModuleCard>
    );
  };

  if (editing) {
    return (
      <div data-view={view} className="view-grid grid grid-cols-12 gap-3 p-3">
        {visibleIds.map((id) => renderCard(id))}
      </div>
    );
  }

  if (view === "beat") {
    const hasUnit = visibleIds.includes("ep-unit");
    const hasEditor = visibleIds.includes("editor");
    const hasPatterns = visibleIds.includes("patterns");

    return (
      <div
        data-view={view}
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto p-3 min-[920px]:overflow-hidden"
      >
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 min-[920px]:flex-row min-[920px]:items-stretch">
          {hasUnit ? (
            <div className="flex w-full min-h-0 flex-col gap-3 min-[920px]:w-[320px] xl:w-[348px] min-[920px]:shrink-0 min-[920px]:overflow-y-auto thin-scroll">
              {renderCard("ep-unit", { unconstrained: true, className: "shrink-0" })}
              {hasPatterns
                ? renderCard("patterns", {
                    unconstrained: true,
                    className: "min-h-[150px] flex-1",
                    bodyClassName: "flex min-h-0 flex-col",
                  })
                : null}
            </div>
          ) : null}

          {hasEditor || (!hasUnit && hasPatterns) ? (
            <div className="flex w-full min-h-0 min-w-0 flex-1 flex-col gap-3">
              {hasEditor
                ? renderCard("editor", {
                    unconstrained: true,
                    className: "min-h-0 flex-1",
                    bodyClassName: "flex min-h-0 flex-col",
                  })
                : null}
              {!hasUnit && hasPatterns
                ? renderCard("patterns", {
                    unconstrained: true,
                    className: "shrink-0 max-h-[260px]",
                    bodyClassName: "flex min-h-0 flex-col",
                  })
                : null}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (view === "song") {
    const hasParts = visibleIds.includes("parts");
    const hasSong = visibleIds.includes("song");
    const hasExport = visibleIds.includes("export");

    return (
      <div
        data-view={view}
        className={`flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3 ${
          soundsTab === "packs" ? "xl:overflow-hidden" : "lg:overflow-hidden"
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row lg:items-stretch">
          {hasParts ? (
            <div className="flex w-full min-h-0 flex-col lg:w-[272px] lg:shrink-0">
              {renderCard("parts", {
                unconstrained: true,
                className: "min-h-0 flex-1",
                bodyClassName: "flex min-h-0 flex-col",
              })}
            </div>
          ) : null}

          {hasSong || hasExport ? (
            <div className="flex w-full min-h-0 min-w-0 flex-1 flex-col gap-3">
              {hasSong ? renderCard("song", { unconstrained: true, className: "min-h-0 flex-1" }) : null}
              {hasExport ? renderCard("export", { unconstrained: true, className: "shrink-0" }) : null}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (view === "sounds") {
    return (
      <div
        data-view={view}
        className={`flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3 ${
          soundsTab === "packs" ? "xl:overflow-hidden" : "lg:overflow-hidden"
        }`}
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <Tabs
            value={soundsTab}
            onValueChange={(next) => {
              if (next) setSoundsTab(next as SoundsSubTab);
            }}
          >
            <TabsList aria-label={messages.nav.sounds}>
              {(["studio", "bank", "packs"] as const).map((tab) => (
                <TabsTab key={tab} value={tab}>
                  {messages.soundsTabs[tab]}
                </TabsTab>
              ))}
              <TabsIndicator />
            </TabsList>
          </Tabs>
        </div>

        {soundsTab === "studio" ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row lg:items-stretch">
            {visibleIds.includes("pads") ? (
              <div className="flex w-full min-h-0 flex-col lg:w-[376px] lg:shrink-0">
                {renderCard("pads", { unconstrained: true, className: "min-h-0 flex-1" })}
              </div>
            ) : null}
            {visibleIds.includes("designer") ? (
              <div className="flex w-full min-h-0 min-w-0 flex-1 flex-col">
                {renderCard("designer", { unconstrained: true, className: "min-h-0 flex-1" })}
              </div>
            ) : null}
          </div>
        ) : soundsTab === "bank" ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-sm border border-line bg-paper">
            <SampleBankBody embedded />
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.85fr)_minmax(280px,0.85fr)]">
            {visibleIds.includes("sample-library")
              ? renderCard("sample-library", { unconstrained: true, className: "min-h-0 flex-1" })
              : null}
            {visibleIds.includes("packs")
              ? renderCard("packs", { unconstrained: true, className: "min-h-0 flex-1" })
              : null}
          </div>
        )}
      </div>
    );
  }

  if (view === "device") {
    return (
      <div
        data-view={view}
        className={`flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3 ${
          soundsTab === "packs" ? "xl:overflow-hidden" : "lg:overflow-hidden"
        }`}
      >
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2 lg:auto-rows-fr">
          {visibleIds.map((id) => renderCard(id, { unconstrained: true, className: "min-h-0" }))}
        </div>
      </div>
    );
  }

  if (view === "learn") {
    const singleVisible = visibleIds.length === 1;
    return (
      <div
        data-view={view}
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-auto p-3 lg:overflow-hidden"
      >
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2 lg:auto-rows-fr">
          {visibleIds.map((id) =>
            renderCard(id, {
              unconstrained: true,
              className: singleVisible ? "min-h-0 lg:col-span-2" : "min-h-0",
              bodyClassName: "flex min-h-0 flex-col",
            }),
          )}
        </div>
      </div>
    );
  }

  return (
    <div data-view={view} className="view-grid grid grid-cols-12 gap-3 p-3">
      {visibleIds.map((id) => renderCard(id))}
    </div>
  );
}
