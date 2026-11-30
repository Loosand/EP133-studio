import { Button, PlainButton } from "@ep133/ui/button";
import {
  BotIcon,
  LibraryIcon,
  MenuIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  RotateCcwIcon,
} from "lucide-react";
import { LiveStripBar } from "@/components/shell/LiveStripBar";
import { TransportControls } from "@/components/shell/TransportControls";
import { useI18n } from "@/stores/i18n-store";
import { useLayoutStore } from "@/stores/layout-store";
import { useRemoteMcpStore } from "@/stores/remote-mcp-store";
import { useSampleBankStore } from "@/stores/sample-bank-store";
import { useStudioStore } from "@/stores/studio-store";

export interface TopbarProps {
  onOpenMobileNav?: () => void;
}

export function Topbar({ onOpenMobileNav }: TopbarProps) {
  const { messages } = useI18n();
  const view = useStudioStore((s) => s.view);

  const sampleBankOpen = useSampleBankStore((s) => s.open);
  const toggleSampleBank = useSampleBankStore((s) => s.toggleOpen);
  const catalog = useSampleBankStore((s) => s.catalog);
  const mcpOpen = useRemoteMcpStore((s) => s.open);
  const toggleMcp = useRemoteMcpStore((s) => s.toggleOpen);
  const mcpStatus = useRemoteMcpStore((s) => s.status);

  const editing = useLayoutStore((s) => s.editing);
  const toggleEditing = useLayoutStore((s) => s.toggleEditing);
  const hiddenModules = useLayoutStore((s) => s.views[view].hidden);
  const showModule = useLayoutStore((s) => s.showModule);
  const resetView = useLayoutStore((s) => s.resetView);

  const sampleCount = catalog?.samples.length ?? 222;

  return (
    <header className="sticky top-0 z-30 border-b border-te-ink/14 bg-paper/90 backdrop-blur-[6px] shadow-[0_1px_3px_rgba(35,31,32,0.05)]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          {onOpenMobileNav ? (
            <PlainButton
              type="button"
              onClick={onOpenMobileNav}
              aria-label={messages.sidebar.openMenu}
              className="rounded-[3px] border border-te-ink/25 bg-paper p-1 text-te-ink md:hidden cursor-pointer"
            >
              <MenuIcon className="size-4" aria-hidden="true" />
            </PlainButton>
          ) : null}
          <span className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-te-ink">
            {messages.nav[view]}
          </span>
        </div>

        <TransportControls />

        <div className="flex min-w-[110px] items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant={mcpOpen ? "primary" : "default"}
            onClick={() => toggleMcp()}
            aria-label={messages.topbar.remoteMcpAria}
          >
            <span
              className={`inline-block size-1.5 shrink-0 rounded-full ${
                mcpStatus === "connected"
                  ? "bg-good"
                  : mcpStatus === "connecting"
                    ? "bg-warn animate-pulse"
                    : mcpStatus === "error"
                      ? "bg-te-red"
                      : "bg-te-muted"
              }`}
              aria-hidden="true"
            />
            <BotIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{messages.topbar.remoteMcp}</span>
          </Button>
          {view === "beat" ? (
            <Button
              size="sm"
              variant={sampleBankOpen ? "primary" : "default"}
              onClick={() => toggleSampleBank()}
              aria-label={messages.topbar.sampleBankAria}
            >
              <LibraryIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{messages.topbar.sampleBank}</span>
              <span className="rounded-[2px] bg-te-ink/10 px-1 font-num text-[10px] font-bold text-te-ink">
                {sampleCount}
              </span>
              {sampleBankOpen ? (
                <PanelRightCloseIcon className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
              ) : (
                <PanelRightOpenIcon className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
              )}
            </Button>
          ) : null}
        </div>
      </div>

      <LiveStripBar />

      {editing ? (
        <div
          data-slot="layout-edit-bar"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-te-ink/25 bg-te-orange-soft px-3 py-1.5 text-xs"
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
