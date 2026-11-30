import { GROUPS, type GroupId, PAD_ROWS } from "@ep133/core/device";
import { Button, PlainButton } from "@ep133/ui/button";
import { useEffect, useRef, useState } from "react";
import type { KitPadRow } from "@/api/types";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { devicePadLabel, usePadsStore } from "@/stores/pads-store";
import { useStudioStore } from "@/stores/studio-store";

const EMPTY_KIT_PADS: KitPadRow[] = [];

export function PadBankSnapshotPanel() {
  const { messages } = useI18n();
  const kitPads = useStudioStore((s) => s.server?.kit.pads) ?? EMPTY_KIT_PADS;
  const connection = useStudioStore((s) => s.server?.connection);
  const auditionPad = useEditorStore((s) => s.auditionPad);
  const setView = useStudioStore((s) => s.setView);

  const project = usePadsStore((s) => s.project);
  const livePads = usePadsStore((s) => s.pads);
  const deviceSelection = usePadsStore((s) => s.deviceSelection);
  const loading = usePadsStore((s) => s.loading);
  const statusError = usePadsStore((s) => s.statusError);
  const loadMap = usePadsStore((s) => s.loadMap);
  const selectPad = usePadsStore((s) => s.selectPad);

  const [group, setGroup] = useState<GroupId>("A");
  const hardware = connection?.connected && !connection.simulated;
  const lastDeviceSelectionRef = useRef<typeof deviceSelection>(null);

  useEffect(() => {
    if (!hardware) {
      lastDeviceSelectionRef.current = null;
      return;
    }
    if (!deviceSelection || deviceSelection === lastDeviceSelectionRef.current) return;
    lastDeviceSelectionRef.current = deviceSelection;
    setGroup(deviceSelection.group);
  }, [hardware, deviceSelection]);

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1">
          {GROUPS.map((g) => (
            <PlainButton
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`rounded-xs border px-2 py-0.5 font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                group === g
                  ? "border-te-ink bg-te-ink text-te-white shadow-te-key"
                  : "border-line bg-te-plate text-te-ink-2 hover:border-te-ink hover:bg-te-white hover:text-te-ink"
              }`}
            >
              {g}
            </PlainButton>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] font-semibold text-te-muted">
            {hardware ? messages.device.padSnapshot : messages.device.padAliases}
            {hardware && project !== null ? ` · P${project}` : ""}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading || !hardware}
            onClick={() => void loadMap()}
          >
            {loading ? messages.device.reading : messages.device.readEp133}
          </Button>
        </div>
      </div>

      {hardware && statusError ? (
        <p role="status" className="font-mono text-[10px] text-te-red">
          {messages.device.padReadFailed}
        </p>
      ) : null}

      <section className="grid grid-cols-3 gap-1.5" aria-label={`Snapshot group ${group}`}>
        {PAD_ROWS.flatMap((row) =>
          row.map((key) => {
            const label = `${group}${key}`;
            const live = hardware ? livePads[label] : undefined;
            const kitRow = hardware ? undefined : kitPads.find((p) => p.pad === label);
            const soundNum = live?.sound ?? null;
            const displayName = hardware
              ? devicePadLabel(live, messages.device)
              : kitRow?.project_1_sound || kitRow?.aliases[0] || "—";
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
                className={`flex min-h-11 min-w-0 flex-col justify-between rounded-xs border p-1.5 text-left transition-colors cursor-pointer ${
                  assigned
                    ? "border-line-strong bg-te-white text-te-ink hover:border-te-orange"
                    : "border-line bg-te-plate text-te-muted hover:border-line-strong"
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
