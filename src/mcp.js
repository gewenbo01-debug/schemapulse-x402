/**
 * Streamable HTTP + stdio MCP Server for SchemaPulse x402 (4 read-only annotated tools).
 */

import { SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  buildTailoredExtractorPack,
  extractStructuredFromHtml,
  extractTables,
  fetchAndExtractUrl,
} from "./schemaEngine.js";

const READONLY_LOCAL = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const READONLY_WEB = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

export const MCP_TOOLS = [
  {
    name: "extract_structured_json",
    description:
      "Fetch any public HTTP(S) URL with SSRF protection and extract deterministic JSON-LD, OpenGraph, HTML tables, pricing/product presets, contacts, and LLM token-savings metrics.",
    annotations: READONLY_WEB,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", description: "Public http(s) URL to extract structured JSON from." },
        preset: {
          type: "string",
          enum: ["auto", "product", "pricing", "article", "tables", "contacts"],
          description: "Schema preset (default auto).",
        },
        fields: {
          type: "string",
          description: "Optional comma-separated selectors (e.g. title,h1,meta[name=description],a[href]).",
        },
      },
    },
  },
  {
    name: "extract_html_tables",
    description:
      "Extract all HTML <table> elements from a public URL into clean JSON header + row objects without needing a browser or LLM.",
    annotations: READONLY_WEB,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", description: "Public http(s) URL containing HTML tables." },
      },
    },
  },
  {
    name: "parse_html_snippet",
    description:
      "Parse a raw HTML string offline into structured JSON-LD, HTML tables, metadata, pricing cues, and token-reduction telemetry.",
    annotations: READONLY_LOCAL,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["html"],
      properties: {
        html: { type: "string", description: "Raw HTML string to parse deterministically offline." },
        url: { type: "string", format: "uri", description: "Optional base URL for resolving relative links." },
        preset: {
          type: "string",
          enum: ["auto", "product", "pricing", "article", "tables", "contacts"],
          description: "Schema preset (default auto).",
        },
        fields: { type: "string", description: "Optional comma-separated custom selectors." },
      },
    },
  },
  {
    name: "generate_extractor_code",
    description:
      "Generate a zero-dependency Node.js + Python scraper script and JSON Schema contract from an HTML snippet or live URL.",
    annotations: READONLY_WEB,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        url: { type: "string", format: "uri", description: "Public http(s) URL to inspect and generate scraper code for." },
        html: { type: "string", description: "Optional offline HTML snippet instead of fetching a live URL." },
      },
    },
  },
];

export async function handleMcpRequest(body, opts = {}) {
  if (!body || typeof body !== "object") {
    return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC request" } };
  }
  const { id = null, method, params = {} } = body;

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVICE_NAME, title: SERVICE_ID, version: SERVICE_VERSION },
      },
    };
  }
  if (method === "notifications/initialized" || method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }
  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  }
  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};
    try {
      let payload;
      if (toolName === "extract_structured_json") {
        payload = await fetchAndExtractUrl(args.url, { preset: args.preset || "auto", fields: args.fields || "", ...opts });
      } else if (toolName === "extract_html_tables") {
        const res = await fetchAndExtractUrl(args.url, { preset: "tables", ...opts });
        payload = { ok: true, url: res.url, tableCount: res.data?.tableCount || 0, tables: res.data?.tables || [], telemetry: res.telemetry };
      } else if (toolName === "parse_html_snippet") {
        if (!args.html || typeof args.html !== "string") {
          payload = { ok: false, error: "Missing 'html' string." };
        } else {
          payload = extractStructuredFromHtml({
            html: args.html,
            url: args.url || "https://example.com",
            preset: args.preset || "auto",
            fields: args.fields || "",
          });
        }
      } else if (toolName === "generate_extractor_code") {
        if (args.html) {
          const ext = extractStructuredFromHtml({ html: args.html, url: args.url || "https://example.com" });
          payload = buildTailoredExtractorPack(ext);
        } else if (args.url) {
          const ext = await fetchAndExtractUrl(args.url, opts);
          payload = buildTailoredExtractorPack(ext);
        } else {
          payload = { ok: false, error: "Provide either 'url' or 'html'." };
        }
      } else {
        return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${toolName}` } };
      }

      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
          isError: payload?.ok === false,
        },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify({ ok: false, error: err?.message || "Tool error" }) }],
          isError: true,
        },
      };
    }
  }
  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unsupported method: ${method}` } };
}
