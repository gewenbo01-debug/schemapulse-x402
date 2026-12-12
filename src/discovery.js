/**
 * Machine-readable discovery documents for SchemaPulse x402.
 */

import {
  CANONICAL_URL,
  GUIDE_SLUGS,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { buildPaymentRequiredBody } from "./x402.js";

export function buildX402Discovery(baseUrl = CANONICAL_URL) {
  const paidExtract = buildPaymentRequiredBody({
    amountAtomic: PRICING.extractJsonAtomic,
    resourceUrl: `${baseUrl}/api/extract-json`,
    description:
      "SSRF-safe deterministic Web-to-JSON schema, JSON-LD, HTML table & token-savings extractor ($0.01 Base USDC).",
    routePath: "/api/extract-json",
  });

  return {
    x402Version: 2,
    service: SERVICE_NAME,
    serviceId: SERVICE_ID,
    version: SERVICE_VERSION,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    resources: [
      `${baseUrl}/api/extract-json`,
      `${baseUrl}/api/extractor-pack`,
      `${baseUrl}/api/inspect`,
      `${baseUrl}/api/sample/extract`,
    ],
    sampleUrl: `${baseUrl}/api/sample/extract`,
    accepts: paidExtract.accepts,
    extensions: paidExtract.extensions,
    mcp: `${baseUrl}/mcp`,
    agentCard: `${baseUrl}/.well-known/agent-card.json`,
    openapi: `${baseUrl}/openapi.json`,
    llms: `${baseUrl}/llms.txt`,
  };
}

export function buildMcpDiscovery(baseUrl = CANONICAL_URL) {
  return {
    $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
    name: SERVICE_ID,
    title: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Zero-API-key Web-to-JSON schema extractor, HTML table/JSON-LD parser & scraper codegen via MCP.",
    url: baseUrl,
    remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
  };
}

export function buildAgentCard(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_NAME,
    description:
      "Autonomous Web-to-JSON Schema Extractor & Tailored Scraper Codegen. Converts public HTML pages into typed JSON-LD, HTML table records, pricing/product presets, and zero-dependency Node/Python extractors.",
    url: `${baseUrl}/api/extract-json`,
    version: SERVICE_VERSION,
    provider: { organization: "Psyverse", url: "https://psyverse.fun" },
    documentationUrl: `${baseUrl}/llms.txt`,
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ["application/json", "text/plain"],
    defaultOutputModes: ["application/json"],
    skills: [
      {
        id: "web-to-json-schema-extraction",
        name: "Web-to-JSON Schema & Table Extraction",
        description:
          "Extract JSON-LD, HTML tables, product prices, SaaS pricing tiers, and contacts while cutting LLM token bloat up to 97%.",
        tags: ["web-scraping", "json-ld", "html-to-json", "table-parser", "base-usdc"],
        examples: [
          "url=https://sovereign-ai.psyverse.fun&preset=auto",
          "url=https://pricing-page.example&preset=pricing",
        ],
      },
    ],
    payment: {
      protocol: "x402",
      priceUsd: PRICING.extractJsonUsd,
      network: "eip155:8453",
      asset: "USDC",
      payTo: PAY_TO_ADDRESS,
    },
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description:
        "Zero-dependency SSRF-safe Web-to-JSON Schema Extractor, HTML Table Parser, Token-Savings Telemetry & Scraper Codegen API.",
      "x-guidance":
        "Use FREE GET /api/inspect or /api/sample/extract first. Use PAID GET/POST /api/extract-json ($0.01) or /api/extractor-pack ($0.50) via Base USDC x402.",
      contact: { name: "GeWenbo (gewenbo.eth)", url: "https://psyverse.fun/payment" },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": { get: { summary: "Health check", security: [], responses: { 200: { description: "Healthy" } } } },
      "/api/sample/extract": {
        get: { summary: "Free calibrated extraction sample (JSON-LD + table + pricing)", security: [], responses: { 200: { description: "JSON payload" } } },
      },
      "/api/inspect": {
        get: {
          summary: "Free live SSRF-safe structured JSON & table inspection",
          security: [],
          parameters: [
            { name: "url", in: "query", schema: { type: "string", format: "uri" } },
            { name: "preset", in: "query", schema: { type: "string", default: "auto" } },
            { name: "fields", in: "query", schema: { type: "string" } },
          ],
          responses: { 200: { description: "Structured JSON extraction" } },
        },
      },
      "/api/extract-json": {
        get: {
          summary: "Paid ($0.01 Base USDC x402) Full Web-to-JSON Schema, JSON-LD, Table & Token-Savings Extraction",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          parameters: [
            { name: "url", in: "query", schema: { type: "string", format: "uri" } },
            { name: "preset", in: "query", schema: { type: "string", default: "auto" } },
            { name: "fields", in: "query", schema: { type: "string" } },
          ],
          responses: {
            200: { description: "Full structured JSON extraction" },
            402: { description: "x402 Payment Required ($0.01 Base USDC)" },
          },
        },
        post: {
          summary: "Paid ($0.01 Base USDC x402) Full Web-to-JSON Schema Extraction (POST)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object", required: ["url"], properties: { url: { type: "string", format: "uri" }, preset: { type: "string", default: "auto" }, fields: { type: "string" } } } } },
          },
          responses: {
            200: { description: "Full structured JSON extraction" },
            402: { description: "x402 Payment Required ($0.01 Base USDC)" },
          },
        },
      },
      "/api/extractor-pack": {
        get: {
          summary: "Paid ($0.50 Base USDC x402) Instant Tailored Node.js + Python Scraper Code & JSON Schema Pack",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.5", currency: "USD" },
          },
          parameters: [
            { name: "url", in: "query", schema: { type: "string", format: "uri" } },
            { name: "preset", in: "query", schema: { type: "string", default: "auto" } },
          ],
          responses: {
            200: { description: "Tailored scraper source pack" },
            402: { description: "x402 Payment Required ($0.50 Base USDC)" },
          },
        },
        post: {
          summary: "Paid ($0.50 Base USDC x402) Instant Tailored Scraper Code Pack (POST)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.5", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object", required: ["url"], properties: { url: { type: "string", format: "uri" }, preset: { type: "string", default: "auto" } } } } },
          },
          responses: {
            200: { description: "Tailored scraper source pack" },
            402: { description: "x402 Payment Required ($0.50 Base USDC)" },
          },
        },
      },
      "/api/kit-manifest": {
        get: { summary: "Inspect $19 SchemaPulse Extraction Kit v1.0 file manifest", security: [], responses: { 200: { description: "Manifest JSON" } } },
      },
      "/api/verify-tx": {
        post: { summary: "Verify 5-chain USDC/USDT tx hash to unlock $19 Extraction Kit ZIP", security: [], responses: { 200: { description: "License token and download URL" } } },
      },
      "/mcp": {
        post: { summary: "Streamable HTTP MCP server (4 read-only annotated tools)", security: [], responses: { 200: { description: "JSON-RPC response" } } },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}

> Zero-API-key Web-to-JSON schema extractor, HTML table/JSON-LD parser & scraper codegen via MCP & x402.

## Endpoints
- Free sample: ${baseUrl}/api/sample/extract
- Free live inspection: ${baseUrl}/api/inspect?url=https://sovereign-ai.psyverse.fun&preset=auto
- Paid x402 JSON extraction ($0.01 Base USDC): ${baseUrl}/api/extract-json
- Paid x402 tailored scraper pack ($0.50 Base USDC): ${baseUrl}/api/extractor-pack
- MCP Streamable HTTP: ${baseUrl}/mcp
- Digital Kit ($19 USDC/USDT on 5 EVM chains or PayPal): ${baseUrl}/#kit

## Guides
${GUIDE_SLUGS.map((s) => `- ${baseUrl}/guides/${s}`).join("\n")}
`;
}

export function buildRobotsTxt(baseUrl = CANONICAL_URL) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
}

export function buildSitemapXml(baseUrl = CANONICAL_URL) {
  const urls = ["/", "/report", ...GUIDE_SLUGS.map((s) => `/guides/${s}`)];
  const entries = urls
    .map(
      (u) =>
        `  <url><loc>${baseUrl}${u}</loc><changefreq>weekly</changefreq><priority>${u === "/" ? "1.0" : "0.8"}</priority></url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
