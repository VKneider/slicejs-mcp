import { z } from "zod";

const ALLOWED_HOSTS = new Set(["127.0.0.1", "localhost"]);

export interface InspectRuntimeArgs {
  host?: "127.0.0.1" | "localhost";
  port?: number;
  includeTree?: boolean;
  includeLogs?: boolean;
  includeEvents?: boolean;
  logLimit?: number;
  timeoutMs?: number;
}

export async function fetchLiveRuntimeSnapshot(args: InspectRuntimeArgs = {}) {
  const host = args.host ?? "127.0.0.1";
  if (!ALLOWED_HOSTS.has(host)) {
    return {
      ok: false,
      error: "forbidden_host",
      message: "Live runtime inspection is restricted to localhost / 127.0.0.1.",
    };
  }

  const port = args.port ?? 3001;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return {
      ok: false,
      error: "invalid_port",
      message: `Port must be an integer between 1 and 65535 (got ${String(port)}).`,
    };
  }

  const timeoutMs = Math.min(Math.max(args.timeoutMs ?? 3000, 200), 10000);
  const params = new URLSearchParams();
  if (args.includeTree) params.set("includeTree", "1");
  if (args.includeLogs) params.set("includeLogs", "1");
  if (args.includeEvents) params.set("includeEvents", "1");
  if (typeof args.logLimit === "number" && Number.isFinite(args.logLimit)) {
    params.set("logLimit", String(Math.min(Math.max(Math.trunc(args.logLimit), 1), 500)));
  }
  params.set("timeout", String(timeoutMs));

  const url = `http://${host}:${port}/@slice-inspect?${params.toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs + 1000);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      if (parsed && typeof parsed === "object") {
        return {
          status: res.status,
          ...(parsed as Record<string, unknown>),
        };
      }
      return {
        ok: false,
        status: res.status,
        error: res.status === 404 ? "not_available" : "http_error",
        message:
          res.status === 404
            ? `Endpoint /@slice-inspect returned 404 on ${host}:${port}. Make sure the Slice.js app is running in development mode (slice dev).`
            : `Dev server on ${host}:${port} returned HTTP ${res.status}.`,
      };
    }

    return parsed ?? { ok: false, error: "empty_response", message: "Empty response from /@slice-inspect." };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: "connection_failed",
      message: `Could not reach Slice.js dev server at http://${host}:${port}/@slice-inspect (${message}). Start the app with 'slice dev' and keep a browser tab open.`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export const sliceInspectRuntimeTool = {
  name: "slice_inspect_runtime",
  description:
    "Inspects a live running Slice.js development app via its local /@slice-inspect SSE bridge and returns a redacted slice.inspect() snapshot (current route, theme, locale, active components, memory-leak orphans, redacted contexts, recent errors, and optional component tree/logs/events). Requires 'slice dev' running locally with at least one open browser tab.",
  parameters: z.object({
    port: z
      .number()
      .int()
      .min(1)
      .max(65535)
      .default(3001)
      .describe("Local port where the Slice.js dev server is running (default: 3001)."),
    host: z
      .enum(["127.0.0.1", "localhost"])
      .default("127.0.0.1")
      .describe("Loopback host of the Slice.js dev server (default: 127.0.0.1)."),
    includeTree: z
      .boolean()
      .default(false)
      .describe("Include the live mounted component hierarchy tree."),
    includeLogs: z
      .boolean()
      .default(false)
      .describe("Include recent redacted slice.logger entries."),
    includeEvents: z
      .boolean()
      .default(false)
      .describe("Include recent recorded EventManager emits (when recording is active)."),
    logLimit: z
      .number()
      .int()
      .min(1)
      .max(500)
      .default(50)
      .describe("Maximum number of log entries to return when includeLogs is true."),
    timeoutMs: z
      .number()
      .int()
      .min(200)
      .max(10000)
      .default(3000)
      .describe("Milliseconds to wait for the connected browser tab to answer."),
  }),
  execute: async (args: InspectRuntimeArgs) => {
    const result = await fetchLiveRuntimeSnapshot(args);
    return JSON.stringify(result, null, 2);
  },
};
