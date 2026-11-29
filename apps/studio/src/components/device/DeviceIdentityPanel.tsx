import { Button } from "@ep133/ui/button";
import { useEffect, useState } from "react";
import { useDeviceStore } from "@/stores/device-store";
import { useI18n } from "@/stores/i18n-store";
import { usePadsStore } from "@/stores/pads-store";
import { useStudioStore } from "@/stores/studio-store";

const EMPTY_PORTS: string[] = [];

export function DeviceIdentityPanel() {
  const { messages } = useI18n();
  const server = useStudioStore((s) => s.server);
  const ports = useStudioStore((s) => s.server?.ports) ?? EMPTY_PORTS;
  const connectPort = useStudioStore((s) => s.connectPort);
  const disconnectPort = useStudioStore((s) => s.disconnectPort);
  const refreshState = useStudioStore((s) => s.refreshState);

  const activeProject = usePadsStore((s) => s.project);
  const deviceTransport = useDeviceStore((s) => s.deviceTransport);

  const conn = server?.connection;
  const displayPort = conn?.port ?? "";
  const currentPort = conn?.simulated ? "simulator" : displayPort;
  const [selectedPort, setSelectedPort] = useState(currentPort || "simulator");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (currentPort) {
      setSelectedPort(currentPort);
    } else if (ports[0]) {
      setSelectedPort((prev) => (prev === "" ? (ports[0] ?? "simulator") : prev));
    }
  }, [currentPort, ports]);

  const statusTone = conn?.connected
    ? conn.simulated
      ? { label: messages.device.simulated, badgeClass: "bg-warn text-te-ink" }
      : { label: messages.device.connected, badgeClass: "bg-good text-paper" }
    : { label: messages.device.offline, badgeClass: "bg-paper-3 text-te-muted" };

  const customAliasesCount = server ? Object.keys(server.kit.custom).length : 0;
  const patternCount = server?.library.patterns.length ?? 0;
  const songCount = server?.library.songs.length ?? 0;

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border-[1.5px] border-te-ink/30 bg-paper-2/80 p-2.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-bold ${statusTone.badgeClass}`}
            >
              {statusTone.label}
            </span>
            <span className="font-mono text-[10px] text-te-muted">
              {messages.device.midiCh} <strong className="font-num text-te-ink">{conn?.channel ?? 1}</strong>
            </span>
            <span className="font-mono text-[10px] text-te-muted">
              IN: <strong className="text-te-ink">{conn?.listening ? "LIVE" : "IDLE"}</strong>
            </span>
            {!conn?.simulated && deviceTransport?.bpm != null && (
              <span className="rounded-[2px] bg-paper px-1 py-0.5 font-num text-[10px] font-bold text-te-ink">
                CLK {Math.round(deviceTransport.bpm)} BPM
              </span>
            )}
          </div>
          <div
            className="truncate font-mono text-[11px] font-semibold text-te-ink"
            title={displayPort || messages.device.noPort}
          >
            {displayPort || messages.device.noPort}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="space-y-1">
          <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-te-muted">
            {messages.device.midiPort}
          </span>
          <SelectField
            aria-label="MIDI Port"
            value={selectedPort}
            onValueChange={setSelectedPort}
            className="h-7 w-full rounded-[2px] border-[1.5px] border-te-ink/40 bg-paper px-2 text-xs text-te-ink"
            items={[
              ...ports.map((port) => ({ value: port, label: port })),
              { value: "simulator", label: messages.device.simulatorOption },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="primary"
            disabled={busy || !selectedPort}
            onClick={() => {
              setBusy(true);
              void connectPort(selectedPort).finally(() => setBusy(false));
            }}
          >
            {conn?.connected && currentPort === selectedPort
              ? messages.device.reconnect
              : messages.device.connect}
          </Button>
          {conn?.connected && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void disconnectPort().finally(() => setBusy(false));
              }}
            >
              {messages.device.disconnect}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void refreshState().finally(() => setBusy(false));
            }}
          >
            {messages.device.refresh}
          </Button>
        </div>
      </div>

      {server?.port_error && (
        <p className="rounded-[2px] border border-te-red/40 bg-te-red/10 px-2 py-1 font-mono text-[11px] text-te-red">
          {server.port_error}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-1.5 border-t border-te-ink/15 pt-2">
        <div className="rounded-[2px] bg-paper-2 px-2 py-1">
          <dt className="font-mono text-[9px] uppercase text-te-muted">{messages.device.activeProject}</dt>
          <dd className="font-num font-bold text-te-ink">
            {activeProject !== null ? `Project ${activeProject}` : "—"}
          </dd>
        </div>
        <div className="rounded-[2px] bg-paper-2 px-2 py-1">
          <dt className="font-mono text-[9px] uppercase text-te-muted">{messages.device.customAliases}</dt>
          <dd className="font-num font-bold text-te-ink">{customAliasesCount}</dd>
        </div>
        <div className="rounded-[2px] bg-paper-2 px-2 py-1">
          <dt className="font-mono text-[9px] uppercase text-te-muted">{messages.device.patterns}</dt>
          <dd className="font-num font-bold text-te-ink">{patternCount}</dd>
        </div>
        <div className="rounded-[2px] bg-paper-2 px-2 py-1">
          <dt className="font-mono text-[9px] uppercase text-te-muted">{messages.device.songs}</dt>
          <dd className="font-num font-bold text-te-ink">{songCount}</dd>
        </div>
      </dl>
    </div>
  );
}

import { SelectField } from "@ep133/ui/select";
