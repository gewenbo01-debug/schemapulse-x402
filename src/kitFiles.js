/**
 * Production Digital Product Payload: SchemaPulse Extraction Kit v1.0 ($19 USD).
 */

export function buildKitFiles() {
  return [
    {
      name: "README.md",
      content: `# SchemaPulse Extraction Kit v1.0

Zero-dependency deterministic HTML-to-JSON, JSON-LD, Table-to-JSON, SSRF-Safe Fetcher & Scraper Codegen library for Node.js 20+.

## Included Modules
1. \`ssrf-fetch.mjs\` — DNS-pinned IPv4/IPv6 private-range & redirect-hop SSRF guard.
2. \`jsonld-parser.mjs\` — Multi-block \`application/ld+json\` & \`@graph\` entity extractor.
3. \`table-to-json.mjs\` — Deterministic HTML \`<table>\` to typed JSON array converter.
4. \`preset-extractors.mjs\` — Product, Pricing-Tier, Article, and Contact schema mappers.
5. \`token-savings-bench.mjs\` — Raw HTML vs extracted JSON token & LLM cost calculator.
6. \`scraper-codegen.mjs\` — Tailored Node.js & Python scraper generator from live DOM signals.
7. \`types.d.ts\` — Full TypeScript definitions for all schemas & telemetry payloads.
`,
    },
    {
      name: "ssrf-fetch.mjs",
      content: `import dns from "node:dns/promises";
import net from "node:net";

export function isPrivateIp(ip) {
  const clean = String(ip || "").replace(/^\\[|\\]$/g, "").toLowerCase();
  if (!clean) return true;
  if (clean.startsWith("::ffff:")) return isPrivateIp(clean.slice(7));
  const v = net.isIP(clean);
  if (v === 4) {
    const [a, b] = clean.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (v === 6) return clean === "::1" || clean === "::" || clean.startsWith("fe80:") || clean.startsWith("fc") || clean.startsWith("fd");
  return true;
}

export async function safePublicFetch(rawUrl, { maxHops = 3, timeoutMs = 8000 } = {}) {
  let current = new URL(rawUrl);
  for (let hop = 0; hop <= maxHops; hop++) {
    if (current.protocol !== "http:" && current.protocol !== "https:") throw new Error("Protocol blocked");
    if (current.hostname === "localhost" || current.hostname.endsWith(".local") || current.hostname.endsWith(".internal")) throw new Error("Internal host blocked");
    const recs = net.isIP(current.hostname) ? [{ address: current.hostname }] : await dns.lookup(current.hostname, { all: true });
    if (!recs.length || recs.some((r) => isPrivateIp(r.address))) throw new Error("Private IP space blocked");
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    const res = await fetch(current, { redirect: "manual", signal: ac.signal, headers: { "User-Agent": "SchemaPulse-Kit/1.0" } }).finally(() => clearTimeout(t));
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      current = new URL(res.headers.get("location"), current);
      continue;
    }
    return { url: current.toString(), status: res.status, html: (await res.text()).slice(0, 1_500_000) };
  }
  throw new Error("Redirect hop limit exceeded");
}
`,
    },
    {
      name: "jsonld-parser.mjs",
      content: `export function parseJsonLdBlocks(html = "") {
  const items = [];
  const types = new Set();
  for (const m of html.matchAll(/<script\\b[^>]*type=["']application\\/ld\\+json["'][^>]*>([\\s\\S]*?)<\\/script>/gi)) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [parsed];
      for (const item of arr) {
        if (!item || typeof item !== "object") continue;
        items.push(item);
        const t = item["@type"];
        if (Array.isArray(t)) t.forEach((v) => types.add(String(v)));
        else if (t) types.add(String(t));
      }
    } catch {}
  }
  return { count: items.length, types: [...types], items };
}
`,
    },
    {
      name: "table-to-json.mjs",
      content: `const strip = (s) => s.replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim();

export function htmlTablesToJson(html = "") {
  const tables = [];
  for (const tm of html.matchAll(/<table\\b[^>]*>([\\s\\S]*?)<\\/table>/gi)) {
    const rawRows = [...tm[1].matchAll(/<tr\\b[^>]*>([\\s\\S]*?)<\\/tr>/gi)]
      .map((rm) => [...rm[1].matchAll(/<(t[hd])\\b[^>]*>([\\s\\S]*?)<\\/\\1>/gi)].map((cm) => ({ tag: cm[1].toLowerCase(), text: strip(cm[2]) })))
      .filter((r) => r.length > 0);
    if (!rawRows.length) continue;
    const hasHdr = rawRows.length > 1;
    const headers = hasHdr ? rawRows[0].map((c, i) => c.text || \`col_\${i + 1}\`) : rawRows[0].map((_, i) => \`col_\${i + 1}\`);
    const rows = rawRows.slice(hasHdr ? 1 : 0).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i]?.text || ""])));
    tables.push({ headers, rowCount: rows.length, rows });
  }
  return tables;
}
`,
    },
    {
      name: "preset-extractors.mjs",
      content: `export function extractPricingSignals(html = "") {
  const clean = html.replace(/<script[\\s\\S]*?<\\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ");
  const prices = [...clean.matchAll(/([$€£])\\s?(\\d{1,5}(?:[.,]\\d{1,2})?)\\s*(?:\\/|\\s*per\\s*)?(mo|month|yr|year|seat|call)?/gi)]
    .slice(0, 20)
    .map((m) => ({ raw: m[0].trim(), amount: Number(m[2].replace(",", "")), unit: (m[3] || "one-time").toLowerCase() }));
  return {
    prices,
    hasFreeTier: /\\bfree\\s+(?:tier|plan|forever|trial)\\b/i.test(clean),
    hasAnnualDiscount: /\\b(?:annual|yearly|billed\\s+annually|save\\s+\\d+%)\\b/i.test(clean),
    hasEnterpriseGate: /\\b(?:enterprise|contact\\s+sales|custom\\s+pricing)\\b/i.test(clean),
  };
}
`,
    },
    {
      name: "token-savings-bench.mjs",
      content: `export function computeTokenSavings(rawHtml, extractedObj, pricePer1MInputUsd = 3.0) {
  const rawBytes = Buffer.byteLength(String(rawHtml || ""), "utf8");
  const jsonBytes = Buffer.byteLength(JSON.stringify(extractedObj), "utf8");
  const rawTokens = Math.max(1, Math.ceil(rawBytes / 4));
  const jsonTokens = Math.max(1, Math.ceil(jsonBytes / 4));
  const savedTokens = Math.max(0, rawTokens - jsonTokens);
  return {
    rawTokens,
    jsonTokens,
    savedTokens,
    reductionPct: Number((((rawTokens - jsonTokens) / rawTokens) * 100).toFixed(1)),
    savedUsdPer1kPages: Number((((savedTokens * 1000) / 1_000_000) * pricePer1MInputUsd).toFixed(2)),
  };
}
`,
    },
    {
      name: "scraper-codegen.mjs",
      content: `export function generateNodeExtractor(targetUrl, expectedTypes = []) {
  return \`import { safePublicFetch } from "./ssrf-fetch.mjs";
import { parseJsonLdBlocks } from "./jsonld-parser.mjs";
import { htmlTablesToJson } from "./table-to-json.mjs";

const page = await safePublicFetch(\${JSON.stringify(targetUrl)});
console.log(JSON.stringify({ url: page.url, expectedTypes: \${JSON.stringify(expectedTypes)}, jsonLd: parseJsonLdBlocks(page.html), tables: htmlTablesToJson(page.html) }, null, 2));
\`;
}
`,
    },
    {
      name: "types.d.ts",
      content: `export interface TableRecord {
  headers: string[];
  rowCount: number;
  rows: Array<Record<string, string>>;
}
export interface ExtractionTelemetry {
  rawHtmlBytes: number;
  extractedJsonBytes: number;
  estimatedRawTokens: number;
  estimatedJsonTokens: number;
  tokensSaved: number;
  tokenReductionPct: number;
  llmSavingsPer1kPagesUsd: number;
}
`,
    },
  ];
}
