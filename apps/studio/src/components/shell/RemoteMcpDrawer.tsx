import { Button, PlainButton } from "@ep133/ui/button";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ep133/ui/drawer";
import { Toggle } from "@ep133/ui/toggle";
import {
  BotIcon,
  CheckIcon,
  CopyIcon,
  PlugIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  Trash2Icon,
  UnplugIcon,
  XIcon,
} from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/stores/i18n-store";
import { buildMcpEndpoint, useRemoteMcpStore } from "@/stores/remote-mcp-store";

type ClientTab = "codex" | "claude" | "json";

function CopyButton({ value, label, copiedLabel }: { value: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <Button size="sm" variant="default" onClick={handleCopy}>
      {copied ? (
        <CheckIcon className="size-3 text-good" aria-hidden="true" />
      ) : (
        <CopyIcon className="size-3" aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </Button>
  );
}

export function RemoteMcpDrawer() {
  const { messages } = useI18n();
  const mcp = messages.remoteMcp;

  const open = useRemoteMcpStore((s) => s.open);
  const setOpen = useRemoteMcpStore((s) => s.setOpen);
  const relayUrl = useRemoteMcpStore((s) => s.relayUrl);
  const setRelayUrl = useRemoteMcpStore((s) => s.setRelayUrl);
  const token = useRemoteMcpStore((s) => s.token);
  const rotateToken = useRemoteMcpStore((s) => s.rotateToken);
  const allowDeviceWrites = useRemoteMcpStore((s) => s.allowDeviceWrites);
  const setAllowDeviceWrites = useRemoteMcpStore((s) => s.setAllowDeviceWrites);
  const status = useRemoteMcpStore((s) => s.status);
  const error = useRemoteMcpStore((s) => s.error);
  const activeTool = useRemoteMcpStore((s) => s.activeTool);
  const recentCalls = useRemoteMcpStore((s) => s.recentCalls);
  const connect = useRemoteMcpStore((s) => s.connect);
  const disconnect = useRemoteMcpStore((s) => s.disconnect);
  const clearCalls = useRemoteMcpStore((s) => s.clearCalls);

  const [clientTab, setClientTab] = useState<ClientTab>("codex");

  const endpointUrl = buildMcpEndpoint(relayUrl, token);
  const codexSnippet = `codex mcp add ep133-studio --url "${endpointUrl}"`;
  const claudeSnippet = `claude mcp add --transport http ep133-studio "${endpointUrl}"`;
  const jsonSnippet = JSON.stringify(
    {
      mcpServers: {
        "ep133-studio": {
          type: "http",
          url: endpointUrl,
        },
      },
    },
    null,
    2,
  );

  const activeSnippet =
    clientTab === "codex" ? codexSnippet : clientTab === "claude" ? claudeSnippet : jsonSnippet;

  const isConnected = status === "connected";
  const isConnecting = status === "connecting";

  const statusDotClass =
    status === "connected"
      ? "bg-good"
      : status === "connecting"
        ? "bg-warn animate-pulse"
        : status === "error"
          ? "bg-te-red"
          : "bg-te-muted";

  const statusLabel =
    status === "connected"
      ? mcp.statusConnected
      : status === "connecting"
        ? mcp.statusConnecting
        : status === "error"
          ? mcp.statusError
          : mcp.statusDisconnected;

  return (
    <Drawer open={open} onOpenChange={setOpen} side="right">
      <DrawerBackdrop />
      <DrawerContent aria-label={mcp.title} className="w-[460px] max-w-[95vw]">
        <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-te-ink bg-paper-2 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BotIcon className="size-4 text-te-orange" aria-hidden="true" />
              <DrawerTitle>{mcp.title}</DrawerTitle>
            </div>
            <DrawerDescription>{mcp.subtitle}</DrawerDescription>
          </div>
          <DrawerClose aria-label={mcp.closeAria}>
            <XIcon className="size-3.5" aria-hidden="true" />
          </DrawerClose>
        </div>

        <div className="thin-scroll flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          {/* Status + Connect/Disconnect */}
          <section className="space-y-2.5 rounded-[4px] border border-te-ink/20 bg-paper-2/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-block size-2.5 rounded-full border border-te-ink ${statusDotClass}`}
                />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-te-ink">
                  {statusLabel}
                </span>
                {activeTool ? (
                  <span className="rounded-[2px] bg-te-orange-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-te-ink">
                    {activeTool}
                  </span>
                ) : null}
              </div>

              {isConnected || isConnecting ? (
                <Button size="sm" variant="default" onClick={disconnect}>
                  <UnplugIcon className="size-3 text-te-red" aria-hidden="true" />
                  <span>{mcp.disconnectBtn}</span>
                </Button>
              ) : (
                <Button size="sm" variant="primary" onClick={connect}>
                  <PlugIcon className="size-3" aria-hidden="true" />
                  <span>{mcp.connectBtn}</span>
                </Button>
              )}
            </div>

            {error ? (
              <p className="rounded-[3px] border border-te-red/40 bg-te-red/10 px-2.5 py-1.5 font-mono text-[11px] text-te-red">
                {error}
              </p>
            ) : null}

            <p className="text-[11px] leading-relaxed text-te-ink-2">{mcp.keepTabHint}</p>
          </section>

          {/* Relay Server URL */}
          <section className="space-y-1.5">
            <label
              htmlFor="remote-mcp-relay-url"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted"
            >
              {mcp.relayUrlLabel}
            </label>
            <input
              id="remote-mcp-relay-url"
              type="url"
              value={relayUrl}
              onChange={(e) => setRelayUrl(e.target.value)}
              placeholder="https://ep133-mcp-relay.loosandzzz.workers.dev"
              className="w-full rounded-[3px] border border-te-ink/30 bg-white px-2.5 py-1.5 font-mono text-[11px] text-te-ink focus:border-te-orange focus:outline-none"
            />
          </section>

          {/* MCP Endpoint URL + Rotate Token */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted">
                {mcp.endpointLabel}
              </span>
              <div className="flex items-center gap-1.5">
                <CopyButton value={endpointUrl} label={mcp.copyBtn} copiedLabel={mcp.copiedBtn} />
                <Button size="sm" variant="default" onClick={rotateToken} title={mcp.rotateHint}>
                  <RefreshCwIcon className="size-3" aria-hidden="true" />
                  <span>{mcp.rotateBtn}</span>
                </Button>
              </div>
            </div>
            <div className="break-all rounded-[3px] border border-te-ink/20 bg-white px-2.5 py-2 font-mono text-[11px] text-te-ink select-all">
              {endpointUrl}
            </div>
          </section>

          {/* Client Setup Snippets */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted">
                {mcp.clientSetupLabel}
              </span>
              <CopyButton value={activeSnippet} label={mcp.copyBtn} copiedLabel={mcp.copiedBtn} />
            </div>

            <div className="flex items-center gap-1">
              {(["codex", "claude", "json"] as const).map((tab) => (
                <PlainButton
                  key={tab}
                  type="button"
                  onClick={() => setClientTab(tab)}
                  className={`cursor-pointer rounded-[3px] border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                    clientTab === tab
                      ? "border-te-ink bg-te-ink text-paper"
                      : "border-te-ink/20 bg-paper-2 text-te-ink-2 hover:bg-white"
                  }`}
                >
                  {tab === "codex" ? "Codex" : tab === "claude" ? "Claude Code" : "Cursor / JSON"}
                </PlainButton>
              ))}
            </div>

            <pre className="thin-scroll overflow-x-auto rounded-[3px] border border-te-ink/20 bg-te-ink px-3 py-2.5 font-mono text-[11px] leading-relaxed text-paper">
              {activeSnippet}
            </pre>
          </section>

          {/* Hardware Write Protection */}
          <section className="flex items-center justify-between gap-3 rounded-[4px] border border-te-ink/20 bg-paper-2/60 p-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-te-ink">
                <ShieldAlertIcon className="size-3.5 text-te-orange" aria-hidden="true" />
                <span>{mcp.allowWritesLabel}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-te-ink-2">{mcp.allowWritesDesc}</p>
            </div>
            <Toggle
              size="sm"
              pressed={allowDeviceWrites}
              onPressedChange={setAllowDeviceWrites}
              aria-label={mcp.allowWritesLabel}
              className="shrink-0"
            >
              {allowDeviceWrites ? mcp.writesOn : mcp.writesOff}
            </Toggle>
          </section>

          {/* Recent Tool Calls */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted">
                {mcp.recentCallsLabel} ({recentCalls.length})
              </span>
              {recentCalls.length > 0 ? (
                <PlainButton
                  type="button"
                  onClick={clearCalls}
                  className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-te-muted hover:text-te-ink"
                >
                  <Trash2Icon className="size-3" aria-hidden="true" />
                  <span>{mcp.clearCallsBtn}</span>
                </PlainButton>
              ) : null}
            </div>

            {recentCalls.length === 0 ? (
              <p className="rounded-[3px] border border-dashed border-paper-3 p-3 text-center font-mono text-[11px] text-te-muted">
                {mcp.noCallsYet}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {recentCalls.map((call) => (
                  <li
                    key={call.id}
                    className="rounded-[3px] border border-paper-3 bg-white/85 px-2.5 py-2 font-mono text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-[2px] px-1 py-0.2 text-[9px] font-bold uppercase ${
                            call.ok ? "bg-good/15 text-good" : "bg-te-red/15 text-te-red"
                          }`}
                        >
                          {call.ok ? "OK" : "ERR"}
                        </span>
                        <span className="font-semibold text-te-ink">{call.tool}</span>
                      </div>
                      <span className="text-[10px] text-te-muted">{call.durationMs}ms</span>
                    </div>
                    {call.summary ? (
                      <p className="mt-1 break-words text-[10px] text-te-ink-2">{call.summary}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
