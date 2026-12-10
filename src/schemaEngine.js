/**
 * SSRF-Safe Deterministic Web-to-JSON Schema Extractor, Table Parser & Tailored Scraper Codegen.
 */

import dns from "node:dns/promises";
import net from "node:net";

const MAX_HTML_BYTES = 1_500_000;
const PRESETS = new Set(["auto", "product", "pricing", "article", "tables", "contacts"]);

const HTML_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  copy: "©",
  reg: "®",
  trade: "™",
  euro: "€",
  pound: "£",
  yen: "¥",
};

export function decodeHtmlEntities(str = "") {
  return String(str)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    })
    .replace(/&([a-zA-Z]+);/g, (full, name) => HTML_ENTITIES[name] ?? full);
}

export function stripTags(html = "") {
  return decodeHtmlEntities(String(html).replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function isPrivateIp(ip) {
  const clean = String(ip || "").replace(/^\[|\]$/g, "").toLowerCase();
  if (!clean) return true;
  if (clean.startsWith("::ffff:")) return isPrivateIp(clean.slice(7));
  const v = net.isIP(clean);
  if (v === 4) {
    const parts = clean.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (v === 6) {
    if (clean === "::1" || clean === "::") return true;
    if (clean.startsWith("fe80:") || clean.startsWith("fc") || clean.startsWith("fd")) return true;
    return false;
  }
  return true;
}

export async function assertSafePublicUrl(rawUrl, { lookupFn = dns.lookup } = {}) {
  let u;
  try {
    u = new URL(String(rawUrl || "").trim());
  } catch {
    throw new Error("Invalid URL format. Provide a full http(s):// public URL.");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    throw new Error("Only http:// or https:// public URLs are allowed.");
  }
  if (u.username || u.password) {
    throw new Error("Credentials inside URL are blocked.");
  }
  const host = u.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    throw new Error("Private or internal hostnames are blocked (SSRF protection).");
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Private IP addresses are blocked (SSRF protection).");
  } else {
    const records = await lookupFn(host, { all: true }).catch(() => []);
    if (!records || !records.length) {
      throw new Error(`DNS resolution failed for ${host}`);
    }
    for (const r of records) {
      if (isPrivateIp(r.address)) {
        throw new Error("Target resolves to private IP space (SSRF protection).");
      }
    }
  }
  return u;
}

export function validateExtractInput(params = {}) {
  const preset = String(params.preset || "auto").toLowerCase().trim();
  if (!PRESETS.has(preset)) {
    return {
      ok: false,
      status: 400,
      error: `Invalid preset '${preset}'. Use auto, product, pricing, article, tables, or contacts.`,
    };
  }
  if (params.html && typeof params.html === "string" && params.html.trim().length > 0) {
    if (Buffer.byteLength(params.html, "utf8") > MAX_HTML_BYTES) {
      return { ok: false, status: 400, error: "HTML payload exceeds 1.5 MB limit." };
    }
    return { ok: true };
  }
  if (!params.url || typeof params.url !== "string" || !params.url.trim()) {
    return { ok: false, status: 400, error: "Missing 'url' (or offline 'html') parameter." };
  }
  try {
    const u = new URL(params.url.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") {
      return { ok: false, status: 400, error: "Only http:// or https:// URLs are supported." };
    }
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || isPrivateIp(h) && net.isIP(h)) {
      return { ok: false, status: 400, error: "Private or localhost URLs are blocked (SSRF protection)." };
    }
  } catch {
    return { ok: false, status: 400, error: "Invalid URL format." };
  }
  return { ok: true };
}

function parseAttributes(tagStr = "") {
  const attrs = {};
  const re = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m;
  while ((m = re.exec(tagStr)) !== null) {
    attrs[m[1].toLowerCase()] = decodeHtmlEntities(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return attrs;
}

export function extractMetaAndLinks(html = "", baseUrl = "https://example.com") {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : "";

  const meta = {};
  const openGraph = {};
  const twitter = {};
  const metaRe = /<meta\b([^>]*)>/gi;
  let m;
  while ((m = metaRe.exec(html)) !== null) {
    const attrs = parseAttributes(m[1]);
    const content = (attrs.content || "").trim();
    if (!content) continue;
    const key = (attrs.name || attrs.property || attrs["http-equiv"] || "").toLowerCase().trim();
    if (!key) continue;
    if (key.startsWith("og:")) {
      openGraph[key.slice(3)] = content;
    } else if (key.startsWith("twitter:")) {
      twitter[key.slice(8)] = content;
    } else {
      meta[key] = content;
    }
  }

  let canonical = "";
  const feeds = [];
  const hreflangs = [];
  const linkRe = /<link\b([^>]*)>/gi;
  while ((m = linkRe.exec(html)) !== null) {
    const attrs = parseAttributes(m[1]);
    const rel = (attrs.rel || "").toLowerCase();
    const href = attrs.href || "";
    if (!href) continue;
    let absHref = href;
    try {
      absHref = new URL(href, baseUrl).toString();
    } catch {
      // keep raw
    }
    if (rel.split(/\s+/).includes("canonical") && !canonical) {
      canonical = absHref;
    }
    if (
      rel.includes("alternate") &&
      (String(attrs.type || "").includes("rss") || String(attrs.type || "").includes("atom"))
    ) {
      feeds.push({ title: attrs.title || rel, type: attrs.type || "", url: absHref });
    }
    if (rel.includes("alternate") && attrs.hreflang) {
      hreflangs.push({ hreflang: attrs.hreflang, url: absHref });
    }
  }

  return {
    title,
    description: meta.description || openGraph.description || twitter.description || "",
    canonical: canonical || openGraph.url || "",
    language: (html.match(/<html[^>]*\blang\s*=\s*["']([^"']+)["']/i) || [])[1] || "",
    openGraph,
    twitter,
    feeds,
    hreflangs,
  };
}

export function extractJsonLd(html = "") {
  const blocks = [];
  const types = new Set();
  const re = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const raw = m[1].trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed["@graph"])
          ? parsed["@graph"]
          : [parsed];
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        blocks.push(item);
        const t = item["@type"];
        if (Array.isArray(t)) t.forEach((x) => types.add(String(x)));
        else if (t) types.add(String(t));
      }
    } catch {
      // ignore malformed ld+json block
    }
  }
  return { count: blocks.length, types: [...types], items: blocks.slice(0, 12) };
}

export function extractTables(html = "") {
  const tables = [];
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tm;
  let idx = 0;
  while ((tm = tableRe.exec(html)) !== null && tables.length < 15) {
    idx += 1;
    const body = tm[1];
    const captionMatch = body.match(/<caption[^>]*>([\s\S]*?)<\/caption>/i);
    const caption = captionMatch ? stripTags(captionMatch[1]) : "";
    const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    const rawRows = [];
    let rm;
    while ((rm = rowRe.exec(body)) !== null) {
      const cellRe = /<(t[hd])\b[^>]*>([\s\S]*?)<\/\1>/gi;
      const cells = [];
      let cm;
      while ((cm = cellRe.exec(rm[1])) !== null) {
        cells.push({ tag: cm[1].toLowerCase(), text: stripTags(cm[2]) });
      }
      if (cells.length) rawRows.push(cells);
    }
    if (!rawRows.length) continue;

    let headers = [];
    let dataStart = 0;
    const firstIsHeader = rawRows[0].every((c) => c.tag === "th") || rawRows.length > 1;
    if (firstIsHeader && rawRows.length > 1) {
      headers = rawRows[0].map((c, i) => c.text || `col_${i + 1}`);
      dataStart = 1;
    } else {
      headers = rawRows[0].map((_, i) => `col_${i + 1}`);
    }

    const records = [];
    for (let r = dataStart; r < rawRows.length; r++) {
      const rowCells = rawRows[r];
      const rec = {};
      for (let c = 0; c < Math.max(headers.length, rowCells.length); c++) {
        const key = headers[c] || `col_${c + 1}`;
        rec[key] = rowCells[c] ? rowCells[c].text : "";
      }
      records.push(rec);
    }
    tables.push({
      index: idx,
      caption: caption || null,
      headers,
      rowCount: records.length,
      rows: records.slice(0, 50),
    });
  }
  return tables;
}

function extractHeadingsAndStats(html = "") {
  const cleanHtml = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, " ");
  const text = stripTags(cleanHtml);
  const words = text ? text.split(/\s+/).filter(Boolean) : [];
  const headings = [];
  const hRe = /<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let hm;
  while ((hm = hRe.exec(cleanHtml)) !== null && headings.length < 30) {
    const val = stripTags(hm[2]);
    if (val) headings.push({ level: hm[1].toLowerCase(), text: val });
  }
  return {
    wordCount: words.length,
    readingTimeMin: Math.max(1, Math.round(words.length / 220)),
    headings,
    cleanTextPreview: text.slice(0, 480),
  };
}

function extractContactsAndLinks(html = "", baseUrl = "https://example.com") {
  const cleanText = stripTags(
    html.replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ")
  );
  const emailMatches = cleanText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const emails = [...new Set(emailMatches.map((e) => e.toLowerCase()))].slice(0, 15);

  const socials = {};
  const legalLinks = {};
  const links = [];
  const seenHref = new Set();
  const aRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let am;
  while ((am = aRe.exec(html)) !== null && links.length < 80) {
    const attrs = parseAttributes(am[1]);
    const href = (attrs.href || "").trim();
    if (!href || href.startsWith("#") || href.startsWith("javascript:")) continue;
    let abs = href;
    try {
      abs = new URL(href, baseUrl).toString();
    } catch {
      continue;
    }
    const label = stripTags(am[2]);
    if (!seenHref.has(abs)) {
      seenHref.add(abs);
      links.push({ text: label.slice(0, 80), url: abs });
    }
    const lower = abs.toLowerCase();
    if (lower.includes("github.com/")) socials.github = socials.github || abs;
    else if (lower.includes("x.com/") || lower.includes("twitter.com/")) socials.x = socials.x || abs;
    else if (lower.includes("linkedin.com/")) socials.linkedin = socials.linkedin || abs;
    else if (lower.includes("discord.gg") || lower.includes("discord.com/invite")) socials.discord = socials.discord || abs;
    else if (lower.includes("youtube.com/")) socials.youtube = socials.youtube || abs;

    if (lower.includes("/privacy")) legalLinks.privacy = legalLinks.privacy || abs;
    if (lower.includes("/terms")) legalLinks.terms = legalLinks.terms || abs;
    if (lower.includes("/pricing")) legalLinks.pricing = legalLinks.pricing || abs;
  }

  return { emails, socials, legalLinks, linkCount: links.length, sampleLinks: links.slice(0, 20) };
}

function extractProductSchema(meta, jsonLd, html) {
  const prodLd =
    jsonLd.items.find((it) => {
      const t = Array.isArray(it["@type"]) ? it["@type"].join(",") : String(it["@type"] || "");
      return /Product|SoftwareApplication|Book|Course/i.test(t);
    }) || null;

  const offers = prodLd?.offers
    ? Array.isArray(prodLd.offers)
      ? prodLd.offers[0]
      : prodLd.offers
    : null;

  const text = stripTags(html.replace(/<script[\s\S]*?<\/script>/gi, " "));
  const priceMatch = text.match(/([$€£])\s?(\d{1,5}(?:[.,]\d{1,2})?)/);

  return {
    name: prodLd?.name || meta.openGraph.title || meta.title || "",
    brand:
      (typeof prodLd?.brand === "object" ? prodLd.brand?.name : prodLd?.brand) ||
      meta.openGraph.site_name ||
      "",
    sku: prodLd?.sku || "",
    price:
      offers?.price ??
      offers?.lowPrice ??
      meta.openGraph["price:amount"] ??
      (priceMatch ? Number(priceMatch[2].replace(",", "")) : null),
    currency:
      offers?.priceCurrency ||
      meta.openGraph["price:currency"] ||
      (priceMatch ? ({ $: "USD", "€": "EUR", "£": "GBP" }[priceMatch[1]] || "USD") : null),
    availability: offers?.availability || "",
    ratingValue: prodLd?.aggregateRating?.ratingValue ?? null,
    reviewCount: prodLd?.aggregateRating?.reviewCount ?? null,
    image: (Array.isArray(prodLd?.image) ? prodLd.image[0] : prodLd?.image) || meta.openGraph.image || "",
  };
}

function extractPricingSignals(html = "", meta = {}, jsonLd = { items: [] }) {
  const cleanText = stripTags(
    html.replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ")
  );
  const priceMatches = [...cleanText.matchAll(/([$€£])\s?(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:\/|\s*per\s*)?(mo|month|yr|year|seat|call|token|request)?/gi)]
    .slice(0, 16)
    .map((m) => ({
      raw: m[0].trim(),
      currency: { $: "USD", "€": "EUR", "£": "GBP" }[m[1]] || "USD",
      amount: Number(m[2].replace(",", "")),
      unit: (m[3] || "one-time").toLowerCase(),
    }));

  const ldOffers = [];
  for (const it of jsonLd.items) {
    const o = it.offers;
    if (!o) continue;
    const arr = Array.isArray(o) ? o : [o];
    for (const item of arr) {
      if (item && (item.price !== undefined || item.lowPrice !== undefined)) {
        ldOffers.push({
          name: item.name || it.name || "Offer",
          price: item.price ?? item.lowPrice,
          currency: item.priceCurrency || "USD",
        });
      }
    }
  }

  return {
    detectedPrices: priceMatches,
    jsonLdOffers: ldOffers,
    hasFreeTierMention: /\bfree\s+(?:tier|plan|forever|trial|preview|sandbox)\b/i.test(cleanText),
    hasAnnualBillingCue: /\b(?:annual|yearly|billed\s+annually|save\s+\d+%)\b/i.test(cleanText),
    hasEnterpriseCue: /\b(?:enterprise|contact\s+sales|custom\s+pricing|sla)\b/i.test(cleanText),
    hasRefundCue: /\b(?:money[- ]back|refund|guarantee|\d+[- ]day)\b/i.test(cleanText),
    pageTitle: meta.title,
  };
}

export function extractCustomFields(html = "", fieldsInput = "") {
  const rawList = String(fieldsInput || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
  if (!rawList.length) return {};

  const out = {};
  for (const field of rawList) {
    const lower = field.toLowerCase();
    if (lower === "title") {
      out[field] = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim() || "";
    } else if (/^h[1-6]$/.test(lower)) {
      const re = new RegExp(`<${lower}\\b[^>]*>([\\s\\S]*?)<\\/${lower}>`, "gi");
      out[field] = [...html.matchAll(re)].map((m) => stripTags(m[1])).filter(Boolean).slice(0, 20);
    } else if (lower.startsWith("meta[") && lower.endsWith("]")) {
      const inner = lower.slice(5, -1).replace(/["']/g, "");
      const key = inner.split("=")[1] || "";
      const re = new RegExp(`<meta\\b[^>]*?(?:name|property)=["']${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'][^>]*>`, "i");
      const tag = html.match(re);
      out[field] = tag ? parseAttributes(tag[0]).content || "" : "";
    } else if (lower === "links" || lower === "a[href]") {
      const re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi;
      out[field] = [...html.matchAll(re)].map((m) => m[1]).slice(0, 30);
    } else if (lower === "images" || lower === "img[src]") {
      const re = /<img\b[^>]*src=["']([^"']+)["'][^>]*>/gi;
      out[field] = [...html.matchAll(re)].map((m) => m[1]).slice(0, 30);
    } else {
      // Tag or class substring fallback
      const safeTag = lower.replace(/[^a-z0-9_-]/g, "");
      if (safeTag) {
        const re = new RegExp(`<${safeTag}\\b[^>]*>([\\s\\S]*?)<\\/${safeTag}>`, "gi");
        const matches = [...html.matchAll(re)].map((m) => stripTags(m[1])).filter(Boolean).slice(0, 15);
        out[field] = matches;
      }
    }
  }
  return out;
}

export function extractStructuredFromHtml({
  html,
  url = "https://example.com",
  preset = "auto",
  fields = "",
  httpStatus = 200,
  latencyMs = 0,
}) {
  const cleanPreset = PRESETS.has(String(preset).toLowerCase()) ? String(preset).toLowerCase() : "auto";
  const rawHtmlBytes = Buffer.byteLength(String(html || ""), "utf8");
  const meta = extractMetaAndLinks(html, url);
  const jsonLd = extractJsonLd(html);
  const tables = extractTables(html);
  const outline = extractHeadingsAndStats(html);
  const contacts = extractContactsAndLinks(html, url);
  const product = extractProductSchema(meta, jsonLd, html);
  const pricing = extractPricingSignals(html, meta, jsonLd);
  const custom = fields ? extractCustomFields(html, fields) : {};

  let presetData;
  if (cleanPreset === "product") presetData = product;
  else if (cleanPreset === "pricing") presetData = pricing;
  else if (cleanPreset === "article") presetData = { ...meta, ...outline };
  else if (cleanPreset === "tables") presetData = { tableCount: tables.length, tables };
  else if (cleanPreset === "contacts") presetData = contacts;
  else {
    presetData = {
      meta,
      jsonLd,
      tables,
      product,
      pricing,
      outline,
      contacts,
      ...(fields ? { custom } : {}),
    };
  }

  const extractedJsonBytes = Buffer.byteLength(JSON.stringify(presetData), "utf8");
  const rawTokens = Math.max(1, Math.ceil(rawHtmlBytes / 4));
  const jsonTokens = Math.max(1, Math.ceil(extractedJsonBytes / 4));
  const savedTokens = Math.max(0, rawTokens - jsonTokens);
  const reductionPct = Math.max(0, Number((((rawTokens - jsonTokens) / rawTokens) * 100).toFixed(1)));
  // Claude Sonnet 4 input ($3 / 1M tokens)
  const llmSavingsPer1kPagesUsd = Number((((savedTokens * 1000) / 1_000_000) * 3.0).toFixed(2));

  const structureSignals = [
    Boolean(meta.title),
    Boolean(meta.description),
    Boolean(meta.canonical),
    Object.keys(meta.openGraph).length >= 2,
    jsonLd.count > 0,
    tables.length > 0 || outline.headings.length >= 2,
    contacts.linkCount >= 3,
  ].filter(Boolean).length;
  const score = Math.min(100, Math.round((structureSignals / 7) * 70 + (reductionPct > 70 ? 30 : reductionPct * 0.4)));
  const grade = score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : "D";

  return {
    ok: true,
    url,
    preset: cleanPreset,
    httpStatus,
    latencyMs,
    score,
    grade,
    telemetry: {
      rawHtmlBytes,
      extractedJsonBytes,
      estimatedRawTokens: rawTokens,
      estimatedJsonTokens: jsonTokens,
      tokensSaved: savedTokens,
      tokenReductionPct: reductionPct,
      llmSavingsPer1kPagesUsd,
      firecrawlEquivalentMonthlyUsd: 19,
    },
    data: presetData,
  };
}

export async function fetchAndExtractUrl(rawUrl, options = {}) {
  const { preset = "auto", fields = "", fetchFn = fetch, lookupFn = dns.lookup, timeoutMs = 8000 } = options;
  const started = Date.now();
  let currentUrl = await assertSafePublicUrl(rawUrl, { lookupFn });

  let res;
  for (let hop = 0; hop <= 3; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      res = await fetchFn(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "SchemaPulse-Extractor/1.0 (+https://schemapulse.psyverse.fun)",
          Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) break;
      const nextUrl = new URL(loc, currentUrl);
      currentUrl = await assertSafePublicUrl(nextUrl.toString(), { lookupFn });
      continue;
    }
    break;
  }

  const rawText = await res.text();
  const capped = rawText.slice(0, MAX_HTML_BYTES);
  const latencyMs = Date.now() - started;

  return extractStructuredFromHtml({
    html: capped,
    url: currentUrl.toString(),
    preset,
    fields,
    httpStatus: res.status,
    latencyMs,
  });
}

export function buildTailoredExtractorPack(extraction) {
  const targetUrl = extraction.url || "https://example.com";
  const jsonLdTypes = extraction.data?.jsonLd?.types || [];
  const tableCount = extraction.data?.tables?.length || 0;
  const sampleTitle = extraction.data?.meta?.title || "Extracted Page";

  const nodeScript = `// Tailored Zero-Dependency Node.js Extractor for ${targetUrl}
// Generated by SchemaPulse x402 (https://schemapulse.psyverse.fun)
import assert from "node:assert/strict";

const TARGET_URL = ${JSON.stringify(targetUrl)};

export async function runExtractor(url = TARGET_URL) {
  const res = await fetch(url, { headers: { "User-Agent": "SchemaPulse-Client/1.0" } });
  if (!res.ok) throw new Error(\`HTTP \${res.status} for \${url}\`);
  const html = await res.text();

  const title = (html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i) || [])[1]?.trim() || "";
  const jsonLd = [];
  for (const m of html.matchAll(/<script\\b[^>]*type=["']application\\/ld\\+json["'][^>]*>([\\s\\S]*?)<\\/script>/gi)) {
    try { jsonLd.push(JSON.parse(m[1])); } catch {}
  }
  const tables = [];
  for (const tm of html.matchAll(/<table\\b[^>]*>([\\s\\S]*?)<\\/table>/gi)) {
    const rows = [...tm[1].matchAll(/<tr\\b[^>]*>([\\s\\S]*?)<\\/tr>/gi)].map((rm) =>
      [...rm[1].matchAll(/<t[hd]\\b[^>]*>([\\s\\S]*?)<\\/t[hd]>/gi)].map((cm) =>
        cm[1].replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim()
      )
    ).filter((r) => r.length > 0);
    if (rows.length) tables.push(rows);
  }
  return { url, title, jsonLdTypes: ${JSON.stringify(jsonLdTypes)}, detectedTables: tables.length, jsonLd, tables };
}

if (import.meta.url === \`file://\${process.argv[1]}\`) {
  runExtractor().then((out) => console.log(JSON.stringify(out, null, 2)));
}
`;

  const pythonScript = `#!/usr/bin/env python3
"""Tailored Zero-Dependency Python Extractor for ${targetUrl}"""
import json, re, urllib.request
from html.parser import HTMLParser

TARGET_URL = ${JSON.stringify(targetUrl)}

class TableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables, self.cur_table, self.cur_row, self.cur_cell = [], None, None, None
    def handle_starttag(self, tag, attrs):
        if tag == "table": self.cur_table = []
        elif tag == "tr" and self.cur_table is not None: self.cur_row = []
        elif tag in ("td", "th") and self.cur_row is not None: self.cur_cell = []
    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cur_cell is not None:
            self.cur_row.append(" ".join("".join(self.cur_cell).split())); self.cur_cell = None
        elif tag == "tr" and self.cur_row is not None:
            if self.cur_row: self.cur_table.append(self.cur_row)
            self.cur_row = None
        elif tag == "table" and self.cur_table is not None:
            self.tables.append(self.cur_table); self.cur_table = None
    def handle_data(self, data):
        if self.cur_cell is not None: self.cur_cell.append(data)

def extract(url=TARGET_URL):
    req = urllib.request.Request(url, headers={"User-Agent": "SchemaPulse-Py/1.0"})
    html = urllib.request.urlopen(req, timeout=10).read().decode("utf-8", "ignore")
    tp = TableParser(); tp.feed(html)
    ld = []
    for raw in re.findall(r'<script[^>]*application/ld\\+json[^>]*>(.*?)</script>', html, re.S | re.I):
        try: ld.append(json.loads(raw))
        except Exception: pass
    title = re.search(r"<title[^>]*>(.*?)</title>", html, re.S | re.I)
    return {"url": url, "title": title.group(1).strip() if title else "", "json_ld": ld, "tables": tp.tables}

if __name__ == "__main__":
    print(json.dumps(extract(), indent=2, ensure_ascii=False))
`;

  const jsonSchemaContract = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: `Extracted schema for ${sampleTitle}`,
    type: "object",
    required: ["url", "title", "jsonLd", "tables"],
    properties: {
      url: { type: "string", format: "uri" },
      title: { type: "string" },
      jsonLdTypes: { type: "array", items: { type: "string" }, examples: [jsonLdTypes] },
      detectedTables: { type: "integer", minimum: 0, examples: [tableCount] },
    },
  };

  return {
    ok: true,
    packVersion: "1.0.0",
    targetUrl,
    summary: {
      jsonLdTypes,
      tableCount,
      tokenReductionPct: extraction.telemetry?.tokenReductionPct ?? 0,
      llmSavingsPer1kPagesUsd: extraction.telemetry?.llmSavingsPer1kPagesUsd ?? 0,
    },
    extraction,
    deliverables: {
      "extractor.mjs": nodeScript,
      "extractor.py": pythonScript,
      "schema.contract.json": jsonSchemaContract,
    },
  };
}

export const CALIBRATED_SAMPLE_HTML = `<!doctype html>
<html lang="en">
<head>
  <title>Acme Cloud GPU Cluster — H100 Managed Pods & Pricing</title>
  <meta name="description" content="Zero-egress H100 80GB GPU nodes with instant API billing and 99.95% uptime SLA." />
  <link rel="canonical" href="https://example.com/pricing" />
  <meta property="og:title" content="Acme Cloud GPU Cluster" />
  <meta property="og:description" content="H100 pods from $1.99/hr with zero egress tax." />
  <style>
    :root { --bg:#070d18; --fg:#e2e8f0; --accent:#38bdf8; }
    body { margin:0; padding:0; font-family:system-ui,sans-serif; background:var(--bg); color:var(--fg); }
    .nav, .hero, .grid, .card, .footer { max-width:1200px; margin:0 auto; padding:24px; }
    .btn { display:inline-block; padding:12px 20px; border-radius:8px; background:var(--accent); color:#000; }
    ${"/* layout utility rule padding-margin-grid-responsive-breakpoint */ ".repeat(35)}
  </style>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "Acme H100 Pod",
    "sku": "ACME-H100-80G",
    "brand": { "@type": "Brand", "name": "Acme Cloud" },
    "offers": { "@type": "Offer", "price": "1.99", "priceCurrency": "USD", "availability": "https://schema.org/InStock" },
    "aggregateRating": { "@type": "AggregateRating", "ratingValue": "4.9", "reviewCount": "142" }
  }
  </script>
</head>
<body>
  <header class="nav">
    <nav aria-label="Main navigation">
      <a href="/features">Features</a> <a href="/docs">Docs</a> <a href="/blog">Blog</a> <a href="/status">Status</a>
      <a href="/changelog">Changelog</a> <a href="/security">Security</a> <a href="/login">Sign In</a>
    </nav>
  </header>
  <main>
    <h1>Acme Cloud H100 GPU Pricing</h1>
    <p>Start with a free tier sandbox or upgrade to dedicated clusters. 14-day money-back guarantee. Contact sales@acmecloud.example for enterprise SLA.</p>
    <h2>Plan Comparison</h2>
    <table>
      <thead><tr><th>Plan</th><th>GPU</th><th>Hourly</th><th>Monthly</th></tr></thead>
      <tbody>
        <tr><td>Starter</td><td>RTX 4090</td><td>$0.44/hr</td><td>$29/mo</td></tr>
        <tr><td>Pro</td><td>H100 80GB</td><td>$1.99/hr</td><td>$199/mo</td></tr>
        <tr><td>Enterprise</td><td>8x H100</td><td>$14.90/hr</td><td>Custom pricing</td></tr>
      </tbody>
    </table>
    <a href="/privacy">Privacy</a>
    <a href="/terms">Terms</a>
    <a href="https://github.com/acme-cloud">GitHub</a>
  </main>
  <script>window.__BOOTSTRAP__ = ${JSON.stringify({ hydrationChunks: Array.from({ length: 40 }, (_, i) => `chunk_${i}_telemetry_payload`) })};</script>
</body>
</html>`;
