import type * as React from "react";
import { ModuleCard } from "@/components/ui/module-card";
import { ViewGuideBanner } from "@/components/ui/view-guide-banner";
import { useI18n } from "@/stores/i18n-store";
import { MODULE_CATALOG, type ModuleId, useLayoutStore, type ViewId } from "@/stores/layout-store";

export interface ViewLayoutProps {
  view: ViewId;
  renderModule: (id: ModuleId) => React.ReactNode;
}

export function ViewLayout({ view, renderModule }: ViewLayoutProps) {
  const { messages } = useI18n();
  const editing = useLayoutStore((s) => s.editing);
  const viewState = useLayoutStore((s) => s.views[view]);
  const moveModule = useLayoutStore((s) => s.moveModule);
  const setModuleSpan = useLayoutStore((s) => s.setModuleSpan);
  const toggleCollapse = useLayoutStore((s) => s.toggleCollapse);
  const hideModule = useLayoutStore((s) => s.hideModule);

  const visibleIds = viewState.order.filter((id) => !viewState.hidden.includes(id));

  return (
    <div data-view={view} className="view-grid grid grid-cols-12 gap-3 p-3">
      <ViewGuideBanner view={view} />
      {visibleIds.map((id, idx) => {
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
            onMove={(dir) => moveModule(view, id, dir)}
            onSpanChange={(nextSpan) => setModuleSpan(view, id, nextSpan)}
            onToggleCollapse={() => toggleCollapse(view, id)}
            onHide={() => hideModule(view, id)}
          >
            {renderModule(id)}
          </ModuleCard>
        );
      })}
    </div>
  );
}
