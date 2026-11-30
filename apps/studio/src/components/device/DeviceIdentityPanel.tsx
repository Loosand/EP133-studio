import { Button } from "@ep133/ui/button";
import { MemoryDial } from "@ep133/ui/memory-dial";
import { SelectField } from "@ep133/ui/select";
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
  const usedBytes = useDeviceStore((s) => s.listing?.bytes ?? s.directory?.bytes ?? 0);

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
      : { label: messages.device.connected, badgeClass: "bg-good text-te-white" }
    : { label: messages.device.offline, badgeClass: "bg-paper-3 text-te-muted" };

  const customAliasesCount = server ? Object.keys(server.kit.custom).length : 0;
  const patternCount = server?.library.patterns.length ?? 0;
  const songCount = server?.library.songs.length ?? 0;

  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-line bg-te-plate p-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-xs px-1.5 py-0.5 font-mono text-[10px] font-bold ${statusTone.badgeClass}`}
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
              <span className="rounded-xs border border-line bg-te-white px-1 py-0.5 font-num text-[10px] font-bold text-te-ink">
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
        <MemoryDial usedMb={usedBytes / 1e6} totalMb={128} label="MEM" size="sm" />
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
            className="h-7 w-full rounded-sm border border-line bg-te-white px-2 text-xs text-te-ink"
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
        <p className="rounded-xs border border-te-red/40 bg-te-red/10 px-2 py-1 font-mono text-[11px] text-te-red">
          {server.port_error}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-1.5 border-t border-te-line-soft pt-1.5">
        <div className="rounded-xs border border-line-subtle bg-te-plate px-2 py-1">
          <dt className="font-mono text-[9px] uppercase text-te-muted">{messages.device.activeProject}</dt>
          <dd className="font-num font-bold text-te-ink">
            {activeProject !== null ? `Project ${activeProject}` : "—"}
          </dd>
        </div>
        <div className="rounded-xs border border-line-subtle bg-te-plate px-2 py-1">
          <dt className="font-mono text-[9px] uppercase text-te-muted">{messages.device.customAliases}</dt>
          <dd className="font-num font-bold text-te-ink">{customAliasesCount}</dd>
        </div>
        <div className="rounded-xs border border-line-subtle bg-te-plate px-2 py-1">
          <dt className="font-mono text-[9px] uppercase text-te-muted">{messages.device.patterns}</dt>
          <dd className="font-num font-bold text-te-ink">{patternCount}</dd>
        </div>
        <div className="rounded-xs border border-line-subtle bg-te-plate px-2 py-1">
          <dt className="font-mono text-[9px] uppercase text-te-muted">{messages.device.songs}</dt>
          <dd className="font-num font-bold text-te-ink">{songCount}</dd>
        </div>
      </dl>

      {/* EP-133 System Settings Codes (100–511) */}
      <div className="border-t border-te-line-soft pt-1.5">
        <div className="mb-1 flex items-center justify-between font-mono text-[9.5px] font-bold uppercase tracking-[0.06em] text-te-ink-2">
          <span>SYS CODES · 100–511</span>
          <span className="font-num text-te-muted">EP-133 OS 2.5</span>
        </div>
        <div className="grid grid-cols-4 gap-1 text-center">
          <div className="rounded-xs border border-line bg-te-white px-1.5 py-0.5">
            <div className="font-num text-[9px] text-te-muted">100 CH</div>
            <div className="font-num text-[11px] font-bold text-te-ink">{conn?.channel ?? 1}</div>
          </div>
          <div className="rounded-xs border border-line bg-te-white px-1.5 py-0.5">
            <div className="font-num text-[9px] text-te-muted">102 CLK</div>
            <div className="font-num text-[11px] font-bold text-te-ink">
              {deviceTransport?.bpm != null ? Math.round(deviceTransport.bpm) : "INT"}
            </div>
          </div>
          <div className="rounded-xs border border-line bg-te-white px-1.5 py-0.5">
            <div className="font-num text-[9px] text-te-muted">104 SYNC</div>
            <div className="font-num text-[11px] font-bold text-te-blue">
              {conn?.connected && !conn.simulated ? "USB" : "LOC"}
            </div>
          </div>
          <div className="rounded-xs border border-line bg-te-white px-1.5 py-0.5">
            <div className="font-num text-[9px] text-te-muted">511 MEM</div>
            <div className="font-num text-[11px] font-bold text-te-ink">
              {(usedBytes / 1e6).toFixed(1)}M
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
