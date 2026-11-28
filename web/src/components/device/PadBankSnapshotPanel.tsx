import { useState } from "react";
import type { KitPadRow } from "@/api/types";
import { Button, PlainButton } from "@/components/ui/button";
import { GROUPS, type GroupId, PAD_ROWS } from "@/domain/device";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { usePadsStore } from "@/stores/pads-store";
import { useStudioStore } from "@/stores/studio-store";

const EMPTY_KIT_PADS: KitPadRow[] = [];

export function PadBankSnapshotPanel() {
  const { messages } = useI18n();
  const kitPads = useStudioStore((s) => s.server?.kit.pads) ?? EMPTY_KIT_PADS;
  const auditionPad = useEditorStore((s) => s.auditionPad);
  const setView = useStudioStore((s) => s.setView);

  const project = usePadsStore((s) => s.project);
  const livePads = usePadsStore((s) => s.pads);
  const loading = usePadsStore((s) => s.loading);
  const loadMap = usePadsStore((s) => s.loadMap);
  const selectPad = usePadsStore((s) => s.selectPad);

  const [group, setGroup] = useState<GroupId>("A");

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-[3px] border-[1.5px] border-te-ink bg-paper-2 p-0.5">
          {GROUPS.map((g) => (
            <PlainButton
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`rounded-[2px] px-2 py-0.5 font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                group === g ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
              }`}
            >
              {g}
            </PlainButton>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {project !== null && (
            <span className="font-mono text-[10px] font-semibold text-te-muted">P{project}</span>
          )}
          <Button type="button" size="sm" variant="outline" disabled={loading} onClick={() => void loadMap()}>
            {loading ? messages.device.reading : messages.device.readEp133}
          </Button>
        </div>
      </div>

      <section className="grid grid-cols-3 gap-1.5" aria-label={`Snapshot group ${group}`}>
        {PAD_ROWS.flatMap((row) =>
          row.map((key) => {
            const label = `${group}${key}`;
            const live = livePads[label];
            const kitRow = kitPads.find((p) => p.pad === label);
            const soundNum = live?.sound ?? null;
            const displayName =
              live?.name ||
              (soundNum ? `slot ${soundNum}` : null) ||
              kitRow?.project_1_sound ||
              kitRow?.aliases[0] ||
              "—";
            const assigned = Boolean(soundNum || kitRow?.project_1_sound || kitRow?.aliases[0]);

            return (
              <PlainButton
                key={label}
                type="button"
                onClick={() => {
                  selectPad(label, { read: false });
                  void auditionPad(label);
                }}
                title={`${label}: ${displayName}`}
                className={`flex min-h-[44px] min-w-0 flex-col justify-between rounded-[2px] border p-1.5 text-left transition-colors cursor-pointer ${
                  assigned
                    ? "border-te-ink/45 bg-paper text-te-ink hover:border-te-orange hover:bg-white"
                    : "border-te-ink/20 bg-paper-2/60 text-te-muted hover:border-te-ink/40"
                }`}
              >
                <div className="flex w-full min-w-0 items-center justify-between gap-1">
                  <span className="font-num shrink-0 text-[10px] font-bold">
                    {key === "Enter" ? "ENT" : key}
                  </span>
                  {soundNum ? (
                    <span className="font-num shrink-0 text-[9px] text-te-muted">#{soundNum}</span>
                  ) : null}
                </div>
                <span className="w-full truncate text-[10px] font-medium">{displayName}</span>
              </PlainButton>
            );
          }),
        )}
      </section>

      <div className="flex items-center justify-between border-t border-te-ink/15 pt-1.5">
        <span className="font-mono text-[10px] text-te-muted">{messages.device.clickToAudition}</span>
        <PlainButton
          type="button"
          onClick={() => setView("sounds")}
          className="font-mono text-[10px] font-semibold uppercase text-te-orange hover:underline cursor-pointer"
        >
          {messages.device.openPadMap}
        </PlainButton>
      </div>
    </div>
  );
}
