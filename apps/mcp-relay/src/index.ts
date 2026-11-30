import { McpRelayRoom, type JsonRpcRequest } from "./relay-room";
import { MCP_TOOLS } from "./tools";

export { McpRelayRoom };

const TOKEN_RE = /^[A-Za-z0-9_-]{24,64}$/;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonResponse(payload: unknown, status = 200): Response {
  return withCors(
    new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    }),
  );
}

function validateToken(raw: string | undefined): string | null {
  if (!raw || !TOKEN_RE.test(raw)) return null;
  return raw;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const segments = url.pathname.split("/").filter(Boolean);

    if (segments.length === 1 && segments[0] === "health" && request.method === "GET") {
      return jsonResponse({
        ok: true,
        service: "ep133-mcp-relay",
        tools: MCP_TOOLS.length,
      });
    }

    if (segments.length === 2) {
      const [route, rawToken] = segments;
      const token = validateToken(rawToken);
      if (!token) {
        return jsonResponse({ ok: false, error: "Invalid session token format." }, 400);
      }

      const stub = env.RELAY_ROOM.getByName(token);

      if (route === "ws") {
        // WebSocket upgrade response (101) cannot be cloned with CORS header wrappers.
        return stub.fetch(request);
      }

      if (route === "status" && request.method === "GET") {
        const status = await stub.getSessionStatus();
        return jsonResponse({ ok: true, ...status });
      }

      if (route === "mcp") {
        if (request.method === "GET") {
          return withCors(
            new Response(
              JSON.stringify({
                jsonrpc: "2.0",
                id: null,
                error: { code: -32000, message: "Use POST for Streamable HTTP MCP requests." },
              }),
              {
                status: 405,
                headers: {
                  Allow: "POST, OPTIONS",
                  "Content-Type": "application/json; charset=utf-8",
                },
              },
            ),
          );
        }

        if (request.method === "POST") {
          let body: unknown;
          try {
            body = await request.json();
          } catch {
            return jsonResponse(
              {
                jsonrpc: "2.0",
                id: null,
                error: { code: -32700, message: "Parse error: invalid JSON body." },
              },
              400,
            );
          }

          if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as JsonRpcRequest).method !== "string") {
            return jsonResponse(
              {
                jsonrpc: "2.0",
                id: null,
                error: { code: -32600, message: "Invalid JSON-RPC 2.0 request object." },
              },
              400,
            );
          }

          const rpcResponse = await stub.handleMcpRequest(body as JsonRpcRequest);
          if (rpcResponse === null) {
            return withCors(new Response(null, { status: 202 }));
          }
          return jsonResponse(rpcResponse, 200);
        }
      }
    }

    return jsonResponse({ ok: false, error: "Not found" }, 404);
  },
};
