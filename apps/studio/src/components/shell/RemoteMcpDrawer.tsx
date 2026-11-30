import { Button, PlainButton } from "@ep133/ui/button";
import { CommandTape, type CommandTapeEntry } from "@ep133/ui/command-tape";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ep133/ui/drawer";
import { Input } from "@ep133/ui/input";
import { StatusPill, type StatusPillTone } from "@ep133/ui/status-pill";
import { Switch } from "@ep133/ui/switch";
import { Tabs, TabsIndicator, TabsList, TabsTab } from "@ep133/ui/tabs";
import {
  BotIcon,
  CheckIcon,
  CopyIcon,
  PlugIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  TerminalIcon,
  Trash2Icon,
  UnplugIcon,
  XIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import type { ViewId } from "@/stores/layout-store";
import { buildMcpEndpoint, useRemoteMcpStore } from "@/stores/remote-mcp-store";
import { useStudioStore } from "@/stores/studio-store";

type ClientTab = "codex" | "claude" | "json";

interface PromptRecipe {
  id: string;
  tag: string;
  prompt: string;
}

const PROMPT_RECIPES_ZH: readonly PromptRecipe[] = [
  {
    id: "bossa",
    tag: "BEAT",
    prompt: "写一段 96 BPM Bossa Lo-Fi 鼓点并加入 Ghost Snare",
  },
  {
    id: "subkick",
    tag: "SYNTH",
    prompt: "在 Sound Designer 里捏一个 808 Sub Kick 音色",
  },
  {
    id: "song",
    tag: "SONG",
    prompt: "把当前节奏编排成 Intro / Main / Break 三段式 Song",
  },
];

const PROMPT_RECIPES_EN: readonly PromptRecipe[] = [
  {
    id: "bossa",
    tag: "BEAT",
    prompt: "Write a 96 BPM Bossa Lo-Fi beat with ghost snares",
  },
  {
    id: "subkick",
    tag: "SYNTH",
    prompt: "Synthesize a punchy 808 Sub Kick in Sound Designer",
  },
  {
    id: "song",
    tag: "SONG",
    prompt: "Arrange the current beat into Intro / Main / Break song sections",
  },
];

function formatCallTime(ts: number): string {
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  return date.toTimeString().slice(0, 8);
}

function targetViewForTool(tool: string): ViewId {
  if (/song|arrang/i.test(tool)) return "song";
  if (/sound|sample|pad|design|synth|kit/i.test(tool)) return "sounds";
  if (/device|midi|sys|backup|alias/i.test(tool)) return "device";
  return "beat";
}

function CopyButton({
  value,
  label,
  copiedLabel,
  size = "sm",
}: {
  value: string;
  label: string;
  copiedLabel: string;
  size?: "xs" | "sm";
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <Button size={size} variant="default" onClick={handleCopy}>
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
  const { locale, messages } = useI18n();
  const isZh = locale === "zh-CN";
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

  const historyCount = useEditorStore((s) => s.history.length);
  const setView = useStudioStore((s) => s.setView);

  const [clientTab, setClientTab] = useState<ClientTab>("codex");
  const [undoneIds, setUndoneIds] = useState<Set<string>>(() => new Set());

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

  const statusTone: StatusPillTone =
    status === "connected"
      ? "good"
      : status === "connecting"
        ? "warn"
        : status === "error"
          ? "danger"
          : "neutral";

  const statusLabel =
    status === "connected"
      ? mcp.statusConnected
      : status === "connecting"
        ? mcp.statusConnecting
        : status === "error"
          ? mcp.statusError
          : mcp.statusDisconnected;

  const recipes = isZh ? PROMPT_RECIPES_ZH : PROMPT_RECIPES_EN;

  const tapeEntries = useMemo<CommandTapeEntry[]>(() => {
    const entries: CommandTapeEntry[] = [];
    if (activeTool) {
      entries.push({
        id: "__active__",
        tool: activeTool,
        summary: isZh ? "执行中…" : "Running...",
        timestamp: "LIVE",
        status: "running",
      });
    }
    for (const call of recentCalls) {
      const undone = undoneIds.has(call.id);
      entries.push({
        id: call.id,
        tool: call.tool,
        summary: call.summary ? `${call.summary} (${call.durationMs}ms)` : `${call.durationMs}ms`,
        timestamp: formatCallTime(call.time),
        status: undone ? "undone" : call.ok ? "done" : "error",
        canAudition: call.ok && /pattern|song|beat|play|design|sound|synth|sample/i.test(call.tool),
        canLocate: call.ok,
        canUndo: call.ok && historyCount > 0 && /pattern|beat|step|edit/i.test(call.tool),
      });
    }
    return entries;
  }, [activeTool, historyCount, isZh, recentCalls, undoneIds]);

  const callsById = useMemo(() => {
    return new Map(recentCalls.map((call) => [call.id, call]));
  }, [recentCalls]);

  const handleAudition = (id: string) => {
    const call = callsById.get(id);
    if (!call) return;
    if (/song/i.test(call.tool)) {
      void useStudioStore.getState().playWhat("song");
      return;
    }
    void useStudioStore.getState().playWhat("pattern");
  };

  const handleLocate = (id: string) => {
    const call = callsById.get(id);
    if (!call) return;
    setView(targetViewForTool(call.tool));
    setOpen(false);
  };

  const handleUndo = (id: string) => {
    useEditorStore.getState().undo();
    setUndoneIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  return (
    <Drawer open={open} onOpenChange={setOpen} side="right">
      <DrawerBackdrop />
      <DrawerContent aria-label={mcp.title} className="w-115 max-w-[95vw]">
        <div className="flex items-center justify-between gap-2 border-b border-te-ink bg-paper-2 px-4 py-3">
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
          <section className="space-y-2.5 rounded-sm border border-te-ink/20 bg-paper-2/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <StatusPill
                  tone={statusTone}
                  label={statusLabel}
                  pulse={isConnecting}
                />
                {activeTool ? (
                  <span className="truncate rounded-xs bg-te-orange-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-te-ink">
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
              <p className="rounded-sm border border-te-red/40 bg-te-red/10 px-2.5 py-1.5 font-mono text-[11px] text-te-red">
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
            <Input
              id="remote-mcp-relay-url"
              type="url"
              value={relayUrl}
              onChange={(e) => setRelayUrl(e.target.value)}
              placeholder="https://ep133-mcp-relay.loosandzzz.workers.dev"
              className="w-full py-1.5 text-[11px]"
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
            <div className="break-all rounded-sm border border-te-ink/20 bg-te-white px-2.5 py-2 font-mono text-[11px] text-te-ink select-all">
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

            <Tabs
              value={clientTab}
              onValueChange={(next) => {
                if (next) setClientTab(next as ClientTab);
              }}
            >
              <TabsList aria-label={mcp.clientSetupLabel} className="w-full justify-start">
                <TabsTab value="codex">Codex</TabsTab>
                <TabsTab value="claude">Claude Code</TabsTab>
                <TabsTab value="json">Cursor / JSON</TabsTab>
                <TabsIndicator />
              </TabsList>
            </Tabs>

            <pre className="thin-scroll overflow-x-auto rounded-sm border border-te-ink bg-te-screen px-3 py-2.5 font-mono text-[11px] leading-relaxed text-te-screen-text">
              {activeSnippet}
            </pre>
          </section>

          {/* Musician Prompt Recipes */}
          <section className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted">
              <TerminalIcon className="size-3 text-te-orange" aria-hidden="true" />
              <span>{isZh ? "乐手常用指令模板" : "Musician Prompt Recipes"}</span>
            </div>
            <ul className="space-y-1.5">
              {recipes.map((recipe) => (
                <li
                  key={recipe.id}
                  className="flex items-center justify-between gap-2 rounded-sm border border-te-ink/15 bg-te-white px-2.5 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 rounded-xs border border-te-ink/25 bg-paper-2 px-1 py-0.5 font-mono text-[9px] font-bold tracking-[0.06em] text-te-ink-2">
                      {recipe.tag}
                    </span>
                    <span className="truncate font-sans text-[11px] text-te-ink">{recipe.prompt}</span>
                  </div>
                  <CopyButton
                    size="xs"
                    value={recipe.prompt}
                    label={mcp.copyBtn}
                    copiedLabel={mcp.copiedBtn}
                  />
                </li>
              ))}
            </ul>
          </section>

          {/* Hardware Write Protection */}
          <section
            className={`flex items-center justify-between gap-3 rounded-sm border p-3 transition-colors ${
              allowDeviceWrites
                ? "border-te-red/60 bg-te-red/8"
                : "border-te-ink/20 bg-paper-2/60"
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-te-ink">
                <ShieldAlertIcon
                  className={`size-3.5 ${allowDeviceWrites ? "text-te-red" : "text-te-orange"}`}
                  aria-hidden="true"
                />
                <span>{mcp.allowWritesLabel}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-te-ink-2">{mcp.allowWritesDesc}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`font-mono text-[10px] font-bold uppercase ${
                  allowDeviceWrites ? "text-te-red" : "text-te-ink-2"
                }`}
              >
                {allowDeviceWrites ? mcp.writesOn : mcp.writesOff}
              </span>
              <Switch
                checked={allowDeviceWrites}
                onCheckedChange={setAllowDeviceWrites}
                aria-label={mcp.allowWritesLabel}
              />
            </div>
          </section>

          {/* Recent Tool Calls -> CommandTape */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted">
                {mcp.recentCallsLabel} ({recentCalls.length})
              </span>
              {recentCalls.length > 0 ? (
                <PlainButton
                  type="button"
                  onClick={() => {
                    clearCalls();
                    setUndoneIds(new Set());
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-te-muted hover:text-te-ink"
                >
                  <Trash2Icon className="size-3" aria-hidden="true" />
                  <span>{mcp.clearCallsBtn}</span>
                </PlainButton>
              ) : null}
            </div>

            <CommandTape
              entries={tapeEntries}
              onAudition={handleAudition}
              onLocate={handleLocate}
              onUndo={handleUndo}
              emptyLabel={mcp.noCallsYet}
              labels={
                isZh
                  ? {
                      audition: "试听",
                      locate: "定位",
                      undo: "撤销",
                      undone: "已撤销",
                    }
                  : undefined
              }
            />
          </section>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
