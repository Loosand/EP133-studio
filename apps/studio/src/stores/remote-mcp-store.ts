import { create } from "zustand";
import { executeRemoteMcpTool } from "@/api/remote-mcp-bridge";
import { STORAGE_PREFIX } from "@/domain/storage";

const TOKEN_STORAGE_KEY = `${STORAGE_PREFIX}remoteMcpToken`;
const RELAY_URL_STORAGE_KEY = `${STORAGE_PREFIX}remoteMcpRelayUrl`;
const DEVICE_WRITES_STORAGE_KEY = `${STORAGE_PREFIX}remoteMcpAllowDeviceWrites`;
const LEGACY_DEFAULT_RELAY_URL = "https://ep133-mcp-relay.loosandzzz.workers.dev";
const DEFAULT_RELAY_URL = import.meta.env.VITE_MCP_RELAY_URL || "https://mcp.ep133.app";
const HEARTBEAT_MS = 25_000;
const MAX_RECENT_CALLS = 30;

export type RemoteMcpStatus = "disconnected" | "connecting" | "connected" | "error";

export interface RemoteMcpCallRecord {
  id: string;
  tool: string;
  ok: boolean;
  durationMs: number;
  time: number;
  summary?: string;
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function readStoredToken(): string {
  if (typeof window === "undefined") return generateSessionToken();
  try {
    const existing = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{24,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSessionToken();
    window.localStorage.setItem(TOKEN_STORAGE_KEY, created);
    return created;
  } catch {
    return generateSessionToken();
  }
}

function readStoredRelayUrl(): string {
  if (typeof window === "undefined") return DEFAULT_RELAY_URL;
  try {
    const existing = window.localStorage.getItem(RELAY_URL_STORAGE_KEY)?.trim();
    if (existing) {
      if (existing === LEGACY_DEFAULT_RELAY_URL) {
        window.localStorage.setItem(RELAY_URL_STORAGE_KEY, DEFAULT_RELAY_URL);
        return DEFAULT_RELAY_URL;
      }
      return existing;
    }
  } catch {
    // Ignore storage access errors.
  }
  return DEFAULT_RELAY_URL;
}

function readStoredAllowDeviceWrites(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(DEVICE_WRITES_STORAGE_KEY);
    if (raw === "0") return false;
  } catch {
    // Ignore storage access errors.
  }
  return true;
}

export function normalizeHttpBase(relayUrl: string): string {
  const trimmed = relayUrl.trim().replace(/\/+$/g, "");
  if (!trimmed) return "http://127.0.0.1:8787";
  if (trimmed.startsWith("ws://")) return `http://${trimmed.slice(5)}`;
  if (trimmed.startsWith("wss://")) return `https://${trimmed.slice(6)}`;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function buildWsEndpoint(relayUrl: string, token: string): string {
  const httpBase = normalizeHttpBase(relayUrl);
  const wsBase = httpBase.startsWith("https://") ? `wss://${httpBase.slice(8)}` : `ws://${httpBase.slice(7)}`;
  return `${wsBase}/ws/${token}`;
}

export function buildMcpEndpoint(relayUrl: string, token: string): string {
  return `${normalizeHttpBase(relayUrl)}/mcp/${token}`;
}

interface RemoteMcpStore {
  open: boolean;
  relayUrl: string;
  token: string;
  allowDeviceWrites: boolean;
  status: RemoteMcpStatus;
  error: string | null;
  activeTool: string | null;
  recentCalls: RemoteMcpCallRecord[];

  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  setRelayUrl: (url: string) => void;
  setAllowDeviceWrites: (allow: boolean) => void;
  rotateToken: () => void;
  connect: () => void;
  disconnect: () => void;
  clearCalls: () => void;
}

let socket: WebSocket | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let wantConnected = false;
let reconnectAttempt = 0;

function clearTimers(): void {
  if (heartbeatTimer !== null) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function closeSocket(): void {
  clearTimers();
  if (socket) {
    const old = socket;
    socket = null;
    try {
      old.onopen = null;
      old.onmessage = null;
      old.onclose = null;
      old.onerror = null;
      old.close(1000, "Client disconnected");
    } catch {
      // Ignore socket teardown errors.
    }
  }
}

function summarizeOutput(value: unknown): string {
  if (typeof value === "string") return value.slice(0, 120);
  const serialized = JSON.stringify(value);
  return serialized.length > 120 ? `${serialized.slice(0, 117)}...` : serialized;
}

export const useRemoteMcpStore = create<RemoteMcpStore>((set, get) => {
  const openSocket = () => {
    closeSocket();
    if (!wantConnected || typeof WebSocket === "undefined") return;

    const { relayUrl, token } = get();
    const wsUrl = buildWsEndpoint(relayUrl, token);
    set({ status: "connecting", error: null });

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch (err) {
      set({
        status: "error",
        error: err instanceof Error ? err.message : "Failed to create WebSocket.",
      });
      return;
    }

    socket = ws;

    ws.onopen = () => {
      if (socket !== ws) return;
      reconnectAttempt = 0;
      set({ status: "connected", error: null });
      heartbeatTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send("ping");
        }
      }, HEARTBEAT_MS);
    };

    ws.onmessage = (event) => {
      if (socket !== ws || typeof event.data !== "string" || event.data === "pong") return;

      let msg: { type?: string; id?: string; tool?: string; args?: Record<string, unknown> };
      try {
        msg = JSON.parse(event.data) as typeof msg;
      } catch {
        return;
      }

      if (msg.type !== "mcp_call" || typeof msg.id !== "string" || typeof msg.tool !== "string") {
        return;
      }

      const callId = msg.id;
      const toolName = msg.tool;
      const toolArgs = msg.args && typeof msg.args === "object" ? msg.args : {};
      const started = Date.now();
      set({ activeTool: toolName });

      void (async () => {
        try {
          const result = await executeRemoteMcpTool(toolName, toolArgs, {
            allowDeviceWrites: get().allowDeviceWrites,
          });
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "mcp_result", id: callId, ok: true, result }));
          }
          const durationMs = Date.now() - started;
          set((state) => ({
            activeTool: state.activeTool === toolName ? null : state.activeTool,
            recentCalls: [
              {
                id: callId,
                tool: toolName,
                ok: true,
                durationMs,
                time: Date.now(),
                summary: summarizeOutput(result),
              },
              ...state.recentCalls,
            ].slice(0, MAX_RECENT_CALLS),
          }));
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "mcp_result", id: callId, ok: false, error: message }));
          }
          const durationMs = Date.now() - started;
          set((state) => ({
            activeTool: state.activeTool === toolName ? null : state.activeTool,
            recentCalls: [
              {
                id: callId,
                tool: toolName,
                ok: false,
                durationMs,
                time: Date.now(),
                summary: message.slice(0, 140),
              },
              ...state.recentCalls,
            ].slice(0, MAX_RECENT_CALLS),
          }));
        }
      })();
    };

    ws.onerror = () => {
      if (socket !== ws) return;
      set({ status: "error", error: "WebSocket connection failed." });
    };

    ws.onclose = (ev) => {
      if (socket !== ws) return;
      clearTimers();
      socket = null;
      if (!wantConnected || ev.code === 4000) {
        wantConnected = false;
        set({
          status: ev.code === 4000 ? "error" : "disconnected",
          error: ev.code === 4000 ? "Replaced by another Studio tab." : null,
          activeTool: null,
        });
        return;
      }
      const delay = Math.min(15_000, 1_000 * 2 ** reconnectAttempt);
      reconnectAttempt += 1;
      set({ status: "connecting", activeTool: null });
      reconnectTimer = setTimeout(() => {
        if (wantConnected) openSocket();
      }, delay);
    };
  };

  return {
    open: false,
    relayUrl: readStoredRelayUrl(),
    token: readStoredToken(),
    allowDeviceWrites: readStoredAllowDeviceWrites(),
    status: "disconnected",
    error: null,
    activeTool: null,
    recentCalls: [],

    setOpen: (open) => set({ open }),
    toggleOpen: () => set((s) => ({ open: !s.open })),

    setRelayUrl: (url) => {
      const cleaned = url.trim();
      try {
        window.localStorage.setItem(RELAY_URL_STORAGE_KEY, cleaned);
      } catch {
        // Ignore storage write errors.
      }
      set({ relayUrl: cleaned });
    },

    setAllowDeviceWrites: (allow) => {
      try {
        window.localStorage.setItem(DEVICE_WRITES_STORAGE_KEY, allow ? "1" : "0");
      } catch {
        // Ignore storage write errors.
      }
      set({ allowDeviceWrites: allow });
    },

    rotateToken: () => {
      const nextToken = generateSessionToken();
      try {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      } catch {
        // Ignore storage write errors.
      }
      const wasActive = wantConnected;
      set({ token: nextToken });
      if (wasActive) {
        openSocket();
      }
    },

    connect: () => {
      wantConnected = true;
      reconnectAttempt = 0;
      openSocket();
    },

    disconnect: () => {
      wantConnected = false;
      closeSocket();
      set({ status: "disconnected", error: null, activeTool: null });
    },

    clearCalls: () => set({ recentCalls: [] }),
  };
});
