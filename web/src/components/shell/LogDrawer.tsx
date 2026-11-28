import { ExternalLinkIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useI18n } from "@/stores/i18n-store";
import { useStudioStore } from "@/stores/studio-store";

function formatTimestamp(epochSeconds: number): string {
  const date = new Date(epochSeconds * 1000);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function LogDrawer() {
  const { messages } = useI18n();
  const open = useStudioStore((s) => s.logOpen);
  const setOpen = useStudioStore((s) => s.setLogOpen);
  const activity = useStudioStore((s) => s.activity);
  const setView = useStudioStore((s) => s.setView);

  const items = [...activity].reverse();

  return (
    <Drawer open={open} onOpenChange={setOpen} side="right">
      <DrawerBackdrop />
      <DrawerContent aria-label="Studio Activity Log">
        <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-te-ink bg-paper-2 px-4 py-3">
          <div>
            <DrawerTitle>{messages.log.title}</DrawerTitle>
            <DrawerDescription>
              {messages.log.description} ({items.length})
            </DrawerDescription>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="default"
              onClick={() => {
                setView("beat");
                setOpen(false);
              }}
            >
              <ExternalLinkIcon className="size-3" aria-hidden="true" />
              {messages.log.openInEditor}
            </Button>
            <DrawerClose aria-label={messages.log.closeAria}>
              <XIcon className="size-3.5" aria-hidden="true" />
            </DrawerClose>
          </div>
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto p-3">
          {items.length === 0 ? (
            <p className="rounded-[3px] border border-dashed border-paper-3 p-4 text-center font-mono text-xs text-te-muted">
              {messages.log.empty}
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {items.map((entry) => {
                const detail = entry.error ?? entry.result ?? JSON.stringify(entry.arguments);
                return (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-2 rounded-[3px] border border-paper-3 bg-white/80 px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-[2px] border border-te-ink px-1 py-0.2 font-mono text-[9px] font-bold uppercase ${
                            entry.error
                              ? "bg-te-red text-paper"
                              : entry.source === "claude"
                                ? "bg-te-orange text-te-ink"
                                : "bg-paper-2 text-te-ink-2"
                          }`}
                        >
                          {entry.source}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-te-ink">
                          {entry.action}
                        </span>
                        <span className="font-mono text-[10px] text-te-muted">
                          {formatTimestamp(entry.time)}
                        </span>
                      </div>
                      {detail && detail !== "{}" ? (
                        <p className="mt-1 break-words font-mono text-[11px] text-te-ink-2">{detail}</p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
