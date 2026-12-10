import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAY_TO_ADDRESS } from "../src/config.js";
import { routeRequest } from "../src/router.js";
import {
  CALIBRATED_SAMPLE_HTML,
  assertSafePublicUrl,
  buildTailoredExtractorPack,
  extractStructuredFromHtml,
} from "../src/schemaEngine.js";
import { buildZipBuffer, evaluateReceiptLogs, getKitManifest, verifyOrderToken, issueOrderToken } from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

async function testSsrfAndExtraction() {
  await assert.rejects(() => assertSafePublicUrl("http://127.0.0.1/admin"), /SSRF|blocked|Private/i);
  await assert.rejects(() => assertSafePublicUrl("http://169.254.169.254/latest/meta-data/"), /SSRF|blocked|Private/i);
  await assert.rejects(() => assertSafePublicUrl("http://localhost:3000"), /SSRF|blocked|Private/i);

  const ext = extractStructuredFromHtml({
    html: CALIBRATED_SAMPLE_HTML,
    url: "https://example.com/pricing",
    preset: "auto",
  });
  assert.equal(ext.ok, true);
  assert.equal(ext.data.jsonLd.types[0], "Product");
  assert.equal(ext.data.tables.length, 1);
  assert.equal(ext.data.tables[0].rows.length, 3);
  assert.equal(ext.data.tables[0].rows[1].Plan, "Pro");
  assert.equal(ext.data.product.price, "1.99");
  assert.ok(ext.telemetry.tokenReductionPct > 0);

  const pack = buildTailoredExtractorPack(ext);
  assert.equal(pack.ok, true);
  assert.ok(pack.deliverables["extractor.mjs"].includes("runExtractor"));
  assert.ok(pack.deliverables["extractor.py"].includes("TableParser"));
  console.log("PASS testSsrfAndExtraction");
}

async function testZipAndMultiChainVerifier() {
  const manifest = getKitManifest();
  assert.equal(manifest.totalFiles, 8);
  const zip = buildZipBuffer();
  assert.equal(zip.slice(0, 2).toString("utf8"), "PK");

  const token = issueOrderToken({
    payer: "0x1111111111111111111111111111111111111111",
    chain: "arbitrum",
    txHash: "0x" + "a".repeat(64),
    amountUsd: 19,
  });
  const claims = verifyOrderToken(token);
  assert.equal(claims.chain, "arbitrum");
  assert.equal(claims.amountUsd, 19);

  const arbUsdt = "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9";
  const receipt = {
    status: "0x1",
    from: "0x1111111111111111111111111111111111111111",
    logs: [
      {
        address: arbUsdt,
        topics: [
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
          "0x0000000000000000000000001111111111111111111111111111111111111111",
          `0x000000000000000000000000${PAY_TO_ADDRESS.slice(2).toLowerCase()}`,
        ],
        data: "0x" + (19000000n).toString(16),
      },
    ],
  };
  const evalRes = evaluateReceiptLogs({
    receipt,
    chainCfg: { tokens: { USDT: { address: arbUsdt, decimals: 6 } } },
    minAtomic: 19000000n,
  });
  assert.equal(evalRes.matched, true);
  assert.equal(evalRes.symbol, "USDT");
  assert.equal(evalRes.amountUsd, 19);
  console.log("PASS testZipAndMultiChainVerifier");
}

async function testHttpAndX402AndMcp() {
  const mockFetch = async () =>
    new Response(CALIBRATED_SAMPLE_HTML, {
      status: 200,
      headers: { "content-type": "text/html" },
    });
  const mockLookup = async () => [{ address: "93.184.216.34", family: 4 }];

  const server = http.createServer((req, res) => routeRequest(req, res, { fetchFn: mockFetch, lookupFn: mockLookup }));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    const html = await home.text();
    assert.ok(html.includes("dashboard.psyverse.fun/tracker.js"));
    assert.ok(html.includes("glama.ai/mcp/connectors/io.github.gewenbo01-debug/schemapulse-x402"));
    assert.ok(html.includes("Inspect included 8 production files"));
    assert.ok(html.includes("/api/sample-kit"));

    const headHome = await fetch(`${base}/`, { method: "HEAD" });
    assert.equal(headHome.status, 200);

    const sampleZipRes = await fetch(`${base}/api/sample-kit`);
    assert.equal(sampleZipRes.status, 200);
    const sampleZipBuf = Buffer.from(await sampleZipRes.arrayBuffer());
    assert.equal(sampleZipBuf.slice(0, 2).toString("utf8"), "PK");
    const sampleZipHead = await fetch(`${base}/api/sample-kit`, { method: "HEAD" });
    assert.equal(sampleZipHead.status, 200);

    const sample = await (await fetch(`${base}/api/sample/extract`)).json();
    assert.equal(sample.ok, true);

    const inspect = await (await fetch(`${base}/api/inspect?url=https://example.com/pricing`)).json();
    assert.equal(inspect.ok, true);
    assert.equal(inspect.data.tables.length, 1);

    // 402-first on zero-param GET & POST for both paid endpoints
    for (const ep of ["/api/extract-json", "/api/extractor-pack"]) {
      const rGet = await fetch(`${base}${ep}`);
      assert.equal(rGet.status, 402);
      assert.ok(rGet.headers.get("payment-required"));
      const rPost = await fetch(`${base}${ep}`, { method: "POST", body: "{}" });
      assert.equal(rPost.status, 402);
    }

    const mcpTools = await (
      await fetch(`${base}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      })
    ).json();
    assert.equal(mcpTools.result.tools.length, 4);
    for (const t of mcpTools.result.tools) {
      assert.equal(t.annotations.readOnlyHint, true);
    }

    const mcpParse = await (
      await fetch(`${base}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: { name: "parse_html_snippet", arguments: { html: CALIBRATED_SAMPLE_HTML, preset: "tables" } },
        }),
      })
    ).json();
    const parsedOut = JSON.parse(mcpParse.result.content[0].text);
    assert.equal(parsedOut.data.tableCount, 1);

    const reportRes = await fetch(`${base}/report?url=https://example.com/pricing`);
    assert.equal(reportRes.status, 200);
    const badgeRes = await fetch(`${base}/badge.svg?url=https://example.com/pricing`);
    assert.equal(badgeRes.status, 200);
    console.log("PASS testHttpAndX402AndMcp");
  } finally {
    server.close();
  }
}

async function testStdioCli() {
  const child = spawn("node", [path.join(PROJECT_ROOT, "bin/cli.mjs"), "--stdio"], { stdio: ["pipe", "pipe", "pipe"] });
  const output = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("stdio timeout")), 5000);
    child.stdout.on("data", (d) => {
      buf += d.toString("utf8");
      if (buf.includes("\n")) {
        clearTimeout(timer);
        resolve(buf.trim());
      }
    });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 7, method: "tools/list" }) + "\n");
  });
  child.kill();
  const parsed = JSON.parse(output);
  assert.equal(parsed.id, 7);
  assert.equal(parsed.result.tools.length, 4);
  console.log("PASS testStdioCli");
}

await testSsrfAndExtraction();
await testZipAndMultiChainVerifier();
await testHttpAndX402AndMcp();
await testStdioCli();
console.log("ALL SCHEMAPULSE TESTS PASSED");
