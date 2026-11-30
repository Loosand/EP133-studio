import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../index";
import { MCP_PROTOCOL_VERSION, McpRelayRoom } from "../relay-room";
import { MCP_TOOLS } from "../tools";

class MockSocket {
  static OPEN = 1;
  readyState = MockSocket.OPEN;
  sent: string[] = [];
  closedWith: { code?: number; reason?: string } | null = null;
  private attachment: unknown = null;

  send(data: string) {
    this.sent.push(data);
  }

  close(code?: number, reason?: string) {
    this.readyState = 3;
    this.closedWith = { code, reason };
  }

  serializeAttachment(value: unknown) {
    this.attachment = value;
  }

  deserializeAttachment() {
    return this.attachment;
  }
}

function createFakeRoomState() {
  const sockets: MockSocket[] = [];
  const state = {
    setWebSocketAutoResponse: vi.fn(),
    acceptWebSocket: vi.fn((ws: MockSocket) => {
      sockets.push(ws);
    }),
    getWebSockets: vi.fn(() => sockets.filter((ws) => ws.readyState === MockSocket.OPEN)),
    _sockets: sockets,
  };
  return state;
}

const VALID_TOKEN = "ep133_test_token_1234567890abcd";

function makeEnv(room: McpRelayRoom): Env {
  const stub = {
    fetch: (req: Request) => room.fetch(req),
    getSessionStatus: () => room.getSessionStatus(),
    handleMcpRequest: (body: Parameters<McpRelayRoom["handleMcpRequest"]>[0]) =>
      room.handleMcpRequest(body),
  };
  return {
    RELAY_ROOM: {
      getByName: vi.fn(() => stub),
    } as unknown as DurableObjectNamespace<McpRelayRoom>,
  };
}

describe("ep133-mcp-relay", () => {
  let roomState: ReturnType<typeof createFakeRoomState>;
  let room: McpRelayRoom;
  let env: Env;

  beforeEach(() => {
    vi.stubGlobal(
      "WebSocketRequestResponsePair",
      class {
        constructor(
          public readonly request: string,
          public readonly response: string,
        ) {}
      },
    );
    roomState = createFakeRoomState();
    room = new McpRelayRoom(roomState as unknown as DurableObjectState, {} as Env);
    env = makeEnv(room);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("handles /health and CORS preflight", async () => {
    const preflight = await worker.fetch(new Request("https://relay.test/mcp/abc", { method: "OPTIONS" }), env);
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const health = await worker.fetch(new Request("https://relay.test/health"), env);
    expect(health.status).toBe(200);
    const body = (await health.json()) as { ok: boolean; service: string; tools: number };
    expect(body).toEqual({
      ok: true,
      service: "ep133-mcp-relay",
      tools: MCP_TOOLS.length,
    });
  });

  it("rejects malformed session tokens and GET on /mcp/:token", async () => {
    const bad = await worker.fetch(
      new Request("https://relay.test/mcp/too-short", {
        method: "POST",
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
      }),
      env,
    );
    expect(bad.status).toBe(400);

    const getMcp = await worker.fetch(new Request(`https://relay.test/mcp/${VALID_TOKEN}`), env);
    expect(getMcp.status).toBe(405);
    expect(getMcp.headers.get("Allow")).toBe("POST, OPTIONS");
  });

  it("handles initialize, notifications/initialized, ping, and tools/list", async () => {
    const initRes = await worker.fetch(
      new Request(`https://relay.test/mcp/${VALID_TOKEN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: { protocolVersion: "2025-03-26" },
        }),
      }),
      env,
    );
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as {
      result: { protocolVersion: string; serverInfo: { name: string }; instructions: string };
    };
    expect(initJson.result.protocolVersion).toBe(MCP_PROTOCOL_VERSION);
    expect(initJson.result.serverInfo.name).toBe("ep133-studio-remote-mcp");
    expect(initJson.result.instructions).toContain("Pattern notation");

    const notifRes = await worker.fetch(
      new Request(`https://relay.test/mcp/${VALID_TOKEN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
      }),
      env,
    );
    expect(notifRes.status).toBe(202);

    const pingRes = await worker.fetch(
      new Request(`https://relay.test/mcp/${VALID_TOKEN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping" }),
      }),
      env,
    );
    expect(await pingRes.json()).toEqual({ jsonrpc: "2.0", id: 2, result: {} });

    const listRes = await worker.fetch(
      new Request(`https://relay.test/mcp/${VALID_TOKEN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/list" }),
      }),
      env,
    );
    const listJson = (await listRes.json()) as { result: { tools: Array<{ name: string }> } };
    expect(listJson.result.tools.map((t) => t.name)).toContain("save_pattern");
    expect(listJson.result.tools.map((t) => t.name)).toContain("list_sample_bank");
  });

  it("returns clear isError message when browser tab is offline", async () => {
    const res = await worker.fetch(
      new Request(`https://relay.test/mcp/${VALID_TOKEN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 10,
          method: "tools/call",
          params: { name: "status", arguments: {} },
        }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      result: { isError: boolean; content: Array<{ text: string }> };
    };
    expect(json.result.isError).toBe(true);
    expect(json.result.content[0]?.text).toContain("not connected");
  });

  it("forwards tools/call to connected browser WebSocket and returns result", async () => {
    const clientSock = new MockSocket();
    const serverSock = new MockSocket();
    vi.stubGlobal(
      "WebSocketPair",
      class {
        0 = clientSock;
        1 = serverSock;
      },
    );
    vi.stubGlobal("WebSocket", MockSocket);
    // Stub Response so status 101 doesn't throw in Node undici
    const RealResponse = globalThis.Response;
    vi.stubGlobal(
      "Response",
      class extends RealResponse {
        constructor(body?: BodyInit | null, init?: ResponseInit & { webSocket?: unknown }) {
          if (init?.status === 101) {
            super(body, { ...init, status: 200 });
            Object.defineProperty(this, "status", { value: 101 });
            return;
          }
          super(body, init);
        }
      },
    );

    const wsUpgrade = await worker.fetch(
      new Request(`https://relay.test/ws/${VALID_TOKEN}`, {
        headers: { Upgrade: "websocket" },
      }),
      env,
    );
    expect(wsUpgrade.status).toBe(101);

    const statusRes = await worker.fetch(new Request(`https://relay.test/status/${VALID_TOKEN}`), env);
    const statusJson = (await statusRes.json()) as { ok: boolean; connected: boolean };
    expect(statusJson.connected).toBe(true);

    const callPromise = worker.fetch(
      new Request(`https://relay.test/mcp/${VALID_TOKEN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 99,
          method: "tools/call",
          params: {
            name: "save_pattern",
            arguments: { name: "house", text: "kick: x...x...x...x..." },
          },
        }),
      }),
      env,
    );

    await vi.waitFor(() => {
      expect(serverSock.sent).toHaveLength(1);
    });

    const outbound = JSON.parse(serverSock.sent[0]!) as {
      type: string;
      id: string;
      tool: string;
      args: Record<string, unknown>;
    };
    expect(outbound.type).toBe("mcp_call");
    expect(outbound.tool).toBe("save_pattern");
    expect(outbound.args).toEqual({ name: "house", text: "kick: x...x...x...x..." });

    await room.webSocketMessage(
      serverSock as unknown as WebSocket,
      JSON.stringify({
        type: "mcp_result",
        id: outbound.id,
        ok: true,
        result: "Saved pattern 'house'",
      }),
    );

    const mcpRes = await callPromise;
    const mcpJson = (await mcpRes.json()) as {
      jsonrpc: string;
      id: number;
      result: { content: Array<{ type: string; text: string }>; isError?: boolean };
    };
    expect(mcpJson.result.isError).toBeUndefined();
    expect(mcpJson.result.content[0]?.text).toBe("Saved pattern 'house'");
  });

  it("rejects unknown tool names and fails pending calls cleanly when browser disconnects", async () => {
    const unknownRes = await worker.fetch(
      new Request(`https://relay.test/mcp/${VALID_TOKEN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 5,
          method: "tools/call",
          params: { name: "nonexistent_tool", arguments: {} },
        }),
      }),
      env,
    );
    const unknownJson = (await unknownRes.json()) as { error: { code: number; message: string } };
    expect(unknownJson.error.code).toBe(-32602);

    const serverSock = new MockSocket();
    roomState._sockets.push(serverSock);
    vi.stubGlobal("WebSocket", MockSocket);

    const callPromise = room.handleMcpRequest({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "play", arguments: { what: "house" } },
    });

    await vi.waitFor(() => {
      expect(serverSock.sent).toHaveLength(1);
    });

    serverSock.readyState = 3;
    await room.webSocketClose(serverSock as unknown as WebSocket, 1001, "Tab closed");

    const disconnectedRes = await callPromise;
    expect((disconnectedRes?.result as { isError: boolean; content: Array<{ text: string }> }).isError).toBe(true);
    expect(
      (disconnectedRes?.result as { content: Array<{ text: string }> }).content[0]?.text,
    ).toContain("Tab closed");
  });
});
