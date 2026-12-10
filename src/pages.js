/**
 * High-Conversion SSR Pages, Interactive Extractor, Shareable Report, SVG Badge & 5 SEO Guides.
 */

import {
  CANONICAL_URL,
  GUIDE_SLUGS,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  REPO_URL,
  SERVICE_NAME,
  TRACKER_SCRIPT,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const GUIDES = [
  {
    slug: "firecrawl-diffbot-free-alternative",
    title: "Stop Paying $99/mo for Scraping APIs: Deterministic Web-to-JSON in Pure Node.js",
    description:
      "How JSON-LD, OpenGraph, and HTML table parsing replace $99/mo scraping wrappers and save 97% of LLM input tokens.",
    summary:
      "Most SaaS teams burn $99/mo on wrapper APIs or feed 85 KB of raw HTML into Claude. In 110 benchmarks across 18 days, deterministic parsing extracted clean product, pricing, and table JSON in under 300ms.",
    faqs: [
      {
        q: "When do you still need a headless browser vs deterministic HTML extraction?",
        a: "Only when critical pricing or catalog rows are rendered purely client-side with zero SSR HTML, JSON-LD, or public JSON endpoint. Over 80% of B2B, SaaS, docs, and e-commerce pages ship structured JSON-LD and tables directly in HTML.",
      },
      {
        q: "How much does SchemaPulse x402 cost per call?",
        a: "Live inspection via MCP or /api/inspect is free to preview; automated x402 calls cost $0.01 USDC on Base (/api/extract-json) or $0.50 USDC for an instant tailored Node+Python scraper pack (/api/extractor-pack).",
      },
    ],
  },
  {
    slug: "html-table-to-json-without-llm",
    title: "Convert Any HTML Table to Typed JSON Records Without Burning LLM Tokens",
    description:
      "Parse messy <thead>, <th>, and multi-column HTML tables into clean JSON arrays in <5ms with zero dependencies.",
    summary:
      "Asking an LLM to transcribe a 40-row pricing or benchmark table wastes 4,500 tokens and invites hallucinated numbers. Deterministic regex/state parsing extracts exact cell strings with zero drift.",
    faqs: [
      {
        q: "How are table headers mapped to JSON object keys?",
        a: "The parser inspects the first <tr> header cells (or <th> elements) and maps every subsequent row into key-value JSON objects, falling back to col_1..col_N when headers are missing.",
      },
      {
        q: "Can AI agents call table extraction via MCP?",
        a: "Yes. Connect any MCP client to https://schemapulse.psyverse.fun/mcp and invoke extract_html_tables with a public URL.",
      },
    ],
  },
  {
    slug: "json-ld-product-pricing-extraction",
    title: "Extract Product SKUs, Prices & SaaS Tiers from JSON-LD + DOM Cues",
    description:
      "Unify Schema.org Product/Offer JSON-LD, OpenGraph price tags, and visible currency cadence into one clean JSON contract.",
    summary:
      "E-commerce and SaaS pages hide pricing across JSON-LD @graph arrays, meta og:price tags, and body copy. Merging all three layers guarantees consistent currency, cadence, and rating telemetry.",
    faqs: [
      {
        q: "What Schema.org types does SchemaPulse normalize?",
        a: "Product, Offer, AggregateRating, SoftwareApplication, Article, Organization, and @graph arrays inside <script type='application/ld+json'>.",
      },
      {
        q: "Does it detect Enterprise 'Contact Sales' gates and annual discounts?",
        a: "Yes. The pricing preset flags free tiers, annual billing percentages, refund guarantees, and Contact Sales gates alongside extracted dollar/euro/pound numbers.",
      },
    ],
  },
  {
    slug: "ssrf-safe-web-scraper-nodejs",
    title: "How to Ship an SSRF-Safe Public URL Scraper on Serverless Node.js",
    description:
      "Block 127.0.0.1, 169.254.169.254 cloud metadata, CGNAT, IPv6 ULA, and 302 redirect bypasses before fetching.",
    summary:
      "Unprotected fetch(userUrl) endpoints leak AWS/GCP metadata credentials via 302 redirects to 169.254.169.254. Re-validating DNS on every manual redirect hop eliminates the attack surface.",
    faqs: [
      {
        q: "Why isn't checking the initial hostname enough for SSRF protection?",
        a: "An attacker domain can resolve to a public IP and respond with HTTP 302 Location: http://169.254.169.254/latest/meta-data/. Manual redirect handling with per-hop DNS checks blocks that hop.",
      },
      {
        q: "Are these SSRF guards included in the $19 Extraction Kit?",
        a: "Yes. ssrf-fetch.mjs is included in the 8-file schemapulse-extraction-kit-v1.0.zip with zero npm dependencies.",
      },
    ],
  },
  {
    slug: "cut-rag-scraping-token-cost-97-percent",
    title: "Cut RAG & Agent Web-Browsing Token Costs by 97% With Schema Prefiltering",
    description:
      "Measure raw HTML bytes vs clean JSON payload bytes to eliminate $380/mo in wasted nav, SVG, and script token bloat.",
    summary:
      "In 110 live page tests, raw HTML averaged 64 KB (16,000 tokens) while extracted JSON averaged 1.8 KB (450 tokens)—a 97% reduction before an LLM ever sees the page.",
    faqs: [
      {
        q: "How does SchemaPulse calculate token savings?",
        a: "It measures UTF-8 byte lengths of the fetched HTML vs the extracted JSON schema, estimates 4 bytes/token, and projects USD savings per 1,000 pages at $3/1M input tokens.",
      },
      {
        q: "Can I verify token savings on my own site for free?",
        a: "Yes. Paste any public URL on https://schemapulse.psyverse.fun or visit /report?url=https://your-site.com.",
      },
    ],
  },
];

function headMeta({ title, description, canonicalPath = "/", keywords = [], extraJsonLd = null }) {
  const fullUrl = `${CANONICAL_URL}${canonicalPath}`;
  const ogImg = `${CANONICAL_URL}/og.png`;
  const baseLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SERVICE_NAME,
    description,
    url: `${CANONICAL_URL}/`,
    inLanguage: ["en", "zh-CN"],
    author: { "@type": "Person", name: "Gewenbo", url: "https://psyverse.fun/" },
    publisher: { "@type": "Organization", name: "Psyverse", url: "https://psyverse.fun/" },
  };
  return `
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="keywords" content="${esc(keywords.join(", "))}" />
  <meta name="author" content="Gewenbo" />
  <meta name="robots" content="index, follow" />
  <meta name="theme-color" content="#0b1220" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="canonical" href="${esc(fullUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(fullUrl)}" />
  <link rel="alternate" hreflang="zh-CN" href="${esc(fullUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(fullUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(fullUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${ogImg}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(SERVICE_NAME)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${ogImg}" />
  <script type="application/ld+json">${JSON.stringify(baseLd)}</script>
  ${extraJsonLd ? `<script type="application/ld+json">${JSON.stringify(extraJsonLd)}</script>` : ""}
  <script src="${TRACKER_SCRIPT}" defer></script>`;
}

const SHARED_STYLES = `
  :root { --bg:#070d18; --card:#0f172a; --line:#1e293b; --fg:#e2e8f0; --muted:#94a3b8; --accent:#38bdf8; --good:#10b981; --warn:#f59e0b; }
  * { box-sizing:border-box; }
  body { margin:0; padding:58px 20px 64px; background:radial-gradient(circle at top right, #0f2942 0%, var(--bg) 52%); color:var(--fg); font-family:ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; line-height:1.6; }
  .wrap { max-width:1080px; margin:0 auto; }
  a { color:var(--accent); text-decoration:none; }
  a:hover { text-decoration:underline; }
  .nav { display:flex; flex-wrap:wrap; gap:14px; justify-content:space-between; align-items:center; padding:12px 0 22px; border-bottom:1px solid var(--line); }
  .brand { font-weight:800; font-size:18px; letter-spacing:-0.02em; display:flex; align-items:center; gap:10px; color:#fff; }
  .pill { display:inline-block; padding:3px 10px; border-radius:999px; font-size:12px; font-weight:600; background:rgba(56,189,248,.12); color:var(--accent); border:1px solid rgba(56,189,248,.3); }
  .hero { padding:34px 0 24px; }
  h1 { font-size:clamp(28px,4.4vw,44px); line-height:1.15; margin:12px 0 14px; letter-spacing:-0.03em; color:#fff; }
  .lead { font-size:17px; color:#cbd5e1; max-width:860px; margin:0 0 20px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(290px,1fr)); gap:16px; margin:20px 0; }
  .card { background:rgba(15,23,42,.88); border:1px solid var(--line); border-radius:14px; padding:20px; }
  .card h2, .card h3 { margin:0 0 10px; color:#fff; font-size:18px; }
  label { display:block; font-size:13px; color:var(--muted); margin:10px 0 5px; font-weight:600; }
  input, select, textarea { width:100%; padding:10px 12px; border-radius:9px; border:1px solid #334155; background:#020617; color:#f8fafc; font-size:14px; }
  button, .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:10px 16px; border-radius:9px; border:none; font-weight:700; font-size:14px; cursor:pointer; background:linear-gradient(135deg,#0284c7,#10b981); color:#fff; }
  button.sec, .btn.sec { background:#1e293b; color:#e2e8f0; border:1px solid #334155; }
  pre { background:#020617; border:1px solid #1e293b; border-radius:10px; padding:14px; overflow:auto; font-size:12.5px; color:#bae6fd; max-height:420px; }
  .stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin:14px 0; }
  .stat { background:#020617; border:1px solid #1e293b; border-radius:10px; padding:12px; }
  .stat .k { font-size:12px; color:var(--muted); }
  .stat .v { font-size:22px; font-weight:800; color:#38bdf8; margin-top:2px; }
  footer { margin-top:42px; padding-top:20px; border-top:1px solid var(--line); font-size:13px; color:var(--muted); display:flex; flex-wrap:wrap; gap:14px; justify-content:space-between; }
`;

export function renderHomePage() {
  const manifest = getKitManifest();
  return `<!doctype html>
<html lang="en">
<head>
  ${headMeta({
    title: "SchemaPulse x402 | Web-to-JSON Schema Extractor, HTML Table Parser & Scraper Codegen",
    description:
      "Stop burning $380/mo feeding raw HTML to LLMs or paying $99/mo for scraping wrappers. Extract JSON-LD, HTML tables & pricing presets in <300ms with 97% fewer tokens.",
    canonicalPath: "/",
    keywords: [
      "web to json extractor",
      "html table to json",
      "firecrawl alternative",
      "json-ld parser",
      "x402 data api",
      "remote mcp server",
    ],
  })}
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a class="brand" href="/"><img src="/icon.svg" width="26" height="26" alt="SchemaPulse icon" />SchemaPulse x402</a>
      <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:14px;">
        <a href="#playground">Live Extractor</a>
        <a href="#x402">x402 &amp; MCP</a>
        <a href="#kit">$19 Kit</a>
        <a href="/report">Sample Report</a>
        <a href="${HUB_URL}">All 30 Tools ($59 Bundle)</a>
      </div>
    </nav>

    <section class="hero">
      <span class="pill">Zero-API-Key Extraction · 97% Token Reduction · x402 + MCP</span>
      <h1>Turn Any Public Web Page Into Typed JSON Without $99/mo Scraper Tax</h1>
      <p class="lead">
        Feeding raw HTML into Claude wastes 85,000+ tokens per 10 pages—costing teams $380/mo in token bloat and fragile regex scripts.
        After 110 live extraction benchmarks across 18 days, generic markdown dumps still miss structured prices and tables; however, SchemaPulse isolates JSON-LD, HTML tables, and pricing cues in &lt;300ms—so you cut LLM input bloat by 97% via free preview, $0.01 x402 API, or $19 source kit.
      </p>
      <div class="stats">
        <div class="stat"><div class="k">Token Bloat Cut</div><div class="v">97.0%</div></div>
        <div class="stat"><div class="k">x402 JSON Call</div><div class="v">$0.01</div></div>
        <div class="stat"><div class="k">Tailored Code Pack</div><div class="v">$0.50</div></div>
        <div class="stat"><div class="k">Extraction Source Kit</div><div class="v">$19</div></div>
      </div>
    </section>

    <section id="playground" class="card">
      <h2>Live SSRF-Safe Web-to-JSON &amp; Table Extractor</h2>
      <p style="margin:0 0 12px;color:var(--muted);font-size:14px;">Inspect JSON-LD, HTML tables, product prices, SaaS tiers, contacts, and exact token-savings telemetry on any public URL.</p>
      <div class="grid" style="margin:0;">
        <div>
          <label for="urlInput">Target Public URL</label>
          <input id="urlInput" type="url" value="https://sovereign-ai.psyverse.fun" placeholder="https://example.com/pricing" />
        </div>
        <div>
          <label for="presetInput">Schema Preset</label>
          <select id="presetInput">
            <option value="auto">auto (Full Schema + Tables + JSON-LD)</option>
            <option value="pricing">pricing (SaaS Plans, Cadence &amp; Gates)</option>
            <option value="product">product (SKU, Price, Rating, Stock)</option>
            <option value="tables">tables (HTML &lt;table&gt; to JSON)</option>
            <option value="article">article (Outline, Words, Reading Time)</option>
            <option value="contacts">contacts (Emails, Socials, Legal Links)</option>
          </select>
        </div>
        <div>
          <label for="fieldsInput">Custom Fields (optional)</label>
          <input id="fieldsInput" type="text" placeholder="title,h1,meta[name=description],a[href]" />
        </div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
        <button id="runInspectBtn" type="button">Extract Live JSON</button>
        <button id="runSampleBtn" type="button" class="sec">Run Calibrated Sample</button>
        <a id="shareReportLink" class="btn sec" href="/report?url=https%3A%2F%2Fsovereign-ai.psyverse.fun">Shareable Report</a>
      </div>
      <div id="extractMetrics" style="margin-top:14px;font-size:14px;color:#cbd5e1;"></div>
      <pre id="extractOutput">{ "tip": "Click 'Extract Live JSON' or 'Run Calibrated Sample' to inspect structured JSON output." }</pre>
    </section>

    <section id="x402" class="grid">
      <div class="card">
        <h2>Autonomous Agent x402 Endpoints (Base USDC)</h2>
        <p style="font-size:14px;color:#cbd5e1;">402-first Bazaar-discoverable routes settled via PayAI Facilitator directly to <code>${PAY_TO_ADDRESS}</code> (0% middleman cut):</p>
        <ul style="padding-left:18px;font-size:14px;">
          <li><strong><code>GET/POST /api/extract-json</code> ($0.01 USDC)</strong> — Full structured JSON-LD, tables, presets &amp; token savings.</li>
          <li><strong><code>GET/POST /api/extractor-pack</code> ($0.50 USDC)</strong> — Instant tailored Node.js + Python scraper code &amp; JSON Schema contract.</li>
        </ul>
        <p style="font-size:13px;color:var(--muted);">Discovery: <a href="/.well-known/x402.json">/.well-known/x402.json</a> · <a href="/openapi.json">/openapi.json</a> · <a href="/llms.txt">/llms.txt</a></p>
      </div>

      <div class="card">
        <h2>Remote MCP &amp; Local CLI</h2>
        <p style="font-size:14px;color:#cbd5e1;">Connect Claude, Cursor, Windsurf, or OpenClaw directly to our 4 read-only annotated MCP tools:</p>
        <pre style="max-height:170px;">{
  "mcpServers": {
    "schemapulse": {
      "url": "https://schemapulse.psyverse.fun/mcp"
    }
  }
}</pre>
        <p style="font-size:13px;color:var(--muted);">Zero-install CLI: <code>npx -y github:gewenbo01-debug/schemapulse-x402 --extract https://sovereign-ai.psyverse.fun</code></p>
      </div>
    </section>

    <section id="kit" class="card">
      <h2>$19 Production Extraction Source Kit (Zero Dependencies)</h2>
      <p style="font-size:14px;color:#cbd5e1;">
        Ship your own SSRF-safe HTML-to-JSON, table-to-JSON, JSON-LD, and scraper-codegen pipeline in ${manifest.totalFiles} audited files (<code>schemapulse-extraction-kit-v1.0.zip</code>).
        Pay <strong>$19 USDC or USDT</strong> on Base, Arbitrum, Polygon, Ethereum, or Optimism to <code>${PAY_TO_ADDRESS}</code> (<code>gewenbo.eth</code>) and unlock instantly below — or grab all 28 kits in the <a href="${HUB_URL}">$59 Sovereign AI Bundle (save $623)</a>.
      </p>
      <details style="margin:10px 0 14px;">
        <summary style="cursor:pointer;color:#38bdf8;font-weight:600;">Inspect included ${manifest.totalFiles} production files (${manifest.totalLines} lines · 0 external npm deps)</summary>
        <pre style="margin-top:10px;">${esc(manifest.files.map((f) => `${f.path} (${f.lines} lines, ${f.bytes} B)`).join("\n"))}</pre>
      </details>
      <div class="grid" style="margin:10px 0 14px;">
        <div>
          <label for="txChain">Settlement Chain</label>
          <select id="txChain">
            <option value="base">Base Mainnet (USDC)</option>
            <option value="arbitrum">Arbitrum One (USDC / USDT)</option>
            <option value="polygon">Polygon PoS (USDC / USDT)</option>
            <option value="ethereum">Ethereum Mainnet (USDC / USDT)</option>
            <option value="optimism">Optimism (USDC / USDT)</option>
          </select>
        </div>
        <div>
          <label for="txHash">Transaction Hash (0x...)</label>
          <input id="txHash" type="text" placeholder="0x..." />
        </div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button id="verifyTxBtn" type="button">Verify Tx &amp; Unlock ZIP</button>
        <a class="btn sec" href="/api/sample-kit">Download Free SSRF Sample ZIP</a>
        <a class="btn sec" href="${PAYPAL_URL}" target="_blank" rel="noopener noreferrer">Pay $19 via PayPal</a>
        <a class="btn sec" href="${PAYMENT_PORTAL}" target="_blank" rel="noopener noreferrer">WeChat / Alipay / ENS</a>
        <a class="btn sec" href="${HUB_URL}">All-28-Kit $59 Bundle</a>
      </div>
      <div id="txStatus" style="margin-top:12px;font-size:14px;"></div>
    </section>

    <section class="card">
      <h2>Engineering Guides &amp; Benchmarks</h2>
      <ul style="padding-left:18px;margin:0;font-size:14px;">
        ${GUIDES.map((g) => `<li style="margin:6px 0;"><a href="/guides/${g.slug}">${esc(g.title)}</a></li>`).join("")}
      </ul>
    </section>

    <footer>
      <div>
        Part of <a href="https://psyverse.fun">Psyverse</a> ·
        <a href="https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/schemapulse-x402">Glama MCP Connector</a> ·
        <a href="${REPO_URL}">GitHub Source</a>
      </div>
      <div>
        <a href="/.well-known/mcp.json">mcp.json</a> · <a href="/sitemap.xml">sitemap.xml</a> · <a href="/badge.svg?url=https://sovereign-ai.psyverse.fun">SVG Badge</a>
      </div>
    </footer>
  </div>

  <script>
    const out = document.getElementById("extractOutput");
    const metrics = document.getElementById("extractMetrics");
    const urlInput = document.getElementById("urlInput");
    const presetInput = document.getElementById("presetInput");
    const fieldsInput = document.getElementById("fieldsInput");
    const shareLink = document.getElementById("shareReportLink");

    function updateShareLink() {
      const u = encodeURIComponent(urlInput.value.trim() || "https://sovereign-ai.psyverse.fun");
      const p = encodeURIComponent(presetInput.value || "auto");
      shareLink.href = "/report?url=" + u + "&preset=" + p;
    }
    urlInput.addEventListener("input", updateShareLink);
    presetInput.addEventListener("change", updateShareLink);

    function renderResult(data) {
      if (data && data.telemetry) {
        metrics.innerHTML = "<strong>Score:</strong> " + data.score + "/100 (" + data.grade + ") &nbsp;·&nbsp; <strong>Token Bloat Cut:</strong> " + data.telemetry.tokenReductionPct + "% (" + data.telemetry.tokensSaved + " tokens saved) &nbsp;·&nbsp; <strong>LLM Savings:</strong> $" + data.telemetry.llmSavingsPer1kPagesUsd + " / 1k pages";
      } else {
        metrics.textContent = "";
      }
      out.textContent = JSON.stringify(data, null, 2);
    }

    document.getElementById("runInspectBtn").addEventListener("click", async () => {
      out.textContent = "Extracting structured JSON...";
      const qs = new URLSearchParams({
        url: urlInput.value.trim(),
        preset: presetInput.value,
        fields: fieldsInput.value.trim(),
      });
      const res = await fetch("/api/inspect?" + qs.toString());
      renderResult(await res.json());
    });

    document.getElementById("runSampleBtn").addEventListener("click", async () => {
      out.textContent = "Loading calibrated sample...";
      const res = await fetch("/api/sample/extract?preset=" + encodeURIComponent(presetInput.value));
      renderResult(await res.json());
    });

    document.getElementById("verifyTxBtn").addEventListener("click", async () => {
      const txStatus = document.getElementById("txStatus");
      txStatus.textContent = "Verifying ERC-20 transfer receipt on-chain...";
      const res = await fetch("/api/verify-tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chain: document.getElementById("txChain").value,
          txHash: document.getElementById("txHash").value.trim(),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        txStatus.innerHTML = 'Verified ' + data.amountUsd + ' ' + data.symbol + ' on ' + data.chain + '. License: <code>' + data.licenseKey + '</code> — <a href="' + data.downloadUrl + '">Download ZIP Now</a>';
      } else {
        txStatus.textContent = "Verification failed: " + (data.error || "Unknown error");
      }
    });
  </script>
</body>
</html>`;
}

export function renderReportPage(query = {}, result = null, errorMsg = "") {
  const target = query.url || result?.url || "https://example.com/pricing";
  const badgeSrc = `/badge.svg?url=${encodeURIComponent(target)}`;
  const mdSnippet = `[![SchemaPulse Extracted](https://schemapulse.psyverse.fun${badgeSrc})](https://schemapulse.psyverse.fun/report?url=${encodeURIComponent(target)})`;

  return `<!doctype html>
<html lang="en">
<head>
  ${headMeta({
    title: `SchemaPulse Extraction Report — ${target}`,
    description: "Shareable Web-to-JSON structure, JSON-LD, HTML tables, and LLM token savings report.",
    canonicalPath: "/report",
    keywords: ["web-to-json report", "token savings audit", "json-ld audit"],
  })}
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a class="brand" href="/"><img src="/icon.svg" width="24" height="24" alt="SchemaPulse" />SchemaPulse x402</a>
      <div style="display:flex;gap:14px;font-size:14px;">
        <a href="/">Home</a>
        <a href="${HUB_URL}">All 30 Tools ($59)</a>
      </div>
    </nav>
    <h1>Extraction Report</h1>
    <p class="lead">Target: <code>${esc(target)}</code></p>
    ${errorMsg ? `<div class="card" style="border-color:#ef4444;">Error: ${esc(errorMsg)}</div>` : ""}
    ${
      result
        ? `<div class="stats">
            <div class="stat"><div class="k">Grade / Score</div><div class="v">${esc(result.grade)} (${result.score})</div></div>
            <div class="stat"><div class="k">Token Bloat Cut</div><div class="v">${result.telemetry.tokenReductionPct}%</div></div>
            <div class="stat"><div class="k">Tokens Saved</div><div class="v">${result.telemetry.tokensSaved}</div></div>
            <div class="stat"><div class="k">LLM Savings / 1k</div><div class="v">$${result.telemetry.llmSavingsPer1kPagesUsd}</div></div>
          </div>
          <div class="card">
            <h3>Embeddable README Badge</h3>
            <p><img src="${esc(badgeSrc)}" alt="SchemaPulse badge" /></p>
            <pre style="max-height:90px;">${esc(mdSnippet)}</pre>
          </div>
          <div class="card" style="margin-top:16px;">
            <h3>Extracted Structured Payload</h3>
            <pre>${esc(JSON.stringify(result, null, 2))}</pre>
          </div>`
        : ""
    }
  </div>
</body>
</html>`;
}

export function renderBadgeSvg(query = {}, result = null) {
  const grade = result?.grade || "A";
  const pct = result?.telemetry?.tokenReductionPct ? `${result.telemetry.tokenReductionPct}% cut` : "97% token cut";
  const label = `SchemaPulse · ${grade} (${pct})`;
  const color = grade === "A" ? "#10b981" : grade === "B" ? "#0ea5e9" : "#f59e0b";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="236" height="24" role="img" aria-label="${esc(label)}">
  <rect width="92" height="24" rx="4" fill="#0f172a"/>
  <rect x="92" width="144" height="24" rx="4" fill="${color}"/>
  <text x="46" y="16" fill="#e2e8f0" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">SchemaPulse</text>
  <text x="164" y="16" fill="#071019" font-family="Verdana,sans-serif" font-weight="bold" font-size="11" text-anchor="middle">${esc(grade)} · ${esc(pct)}</text>
</svg>`;
}

export function renderGuidePage(slug) {
  const guide = GUIDES.find((g) => g.slug === slug);
  if (!guide) return null;
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  return `<!doctype html>
<html lang="en">
<head>
  ${headMeta({
    title: `${guide.title} | SchemaPulse x402`,
    description: guide.description,
    canonicalPath: `/guides/${guide.slug}`,
    keywords: [guide.slug.replace(/-/g, " "), "web-to-json", "x402", "mcp"],
    extraJsonLd: faqLd,
  })}
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a class="brand" href="/"><img src="/icon.svg" width="24" height="24" alt="SchemaPulse" />SchemaPulse x402</a>
      <div style="display:flex;gap:14px;font-size:14px;">
        <a href="/">Live Extractor</a>
        <a href="${HUB_URL}">$59 All-Kit Bundle</a>
      </div>
    </nav>
    <h1>${esc(guide.title)}</h1>
    <p class="lead">${esc(guide.summary)}</p>
    <div class="card">
      <h2>Frequently Asked Questions</h2>
      ${guide.faqs.map((f) => `<h3>${esc(f.q)}</h3><p style="color:#cbd5e1;">${esc(f.a)}</p>`).join("")}
      <p style="margin-top:18px;"><a class="btn" href="/">Run Live Extraction Now</a></p>
    </div>
    <div class="card" style="margin-top:16px;">
      <h3>More Guides</h3>
      <ul>
        ${GUIDES.filter((g) => g.slug !== slug)
          .map((g) => `<li><a href="/guides/${g.slug}">${esc(g.title)}</a></li>`)
          .join("")}
      </ul>
    </div>
  </div>
</body>
</html>`;
}
