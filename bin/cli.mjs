#!/usr/bin/env node
/**
 * SchemaPulse x402 CLI & Local stdio MCP Server.
 * Usage:
 *   npx -y github:gewenbo01-debug/schemapulse-x402 --stdio
 *   npx -y github:gewenbo01-debug/schemapulse-x402 --extract https://sovereign-ai.psyverse.fun --preset auto
 *   npx -y github:gewenbo01-debug/schemapulse-x402 --tables https://example.com
 */

import readline from "node:readline";
import { handleMcpRequest } from "../src/mcp.js";
import { CALIBRATED_SAMPLE_HTML, extractStructuredFromHtml, fetchAndExtractUrl } from "../src/schemaEngine.js";

function parseArgs(argv) {
  const out = { stdio: false, tables: false, url: "", preset: "auto", fields: "" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--stdio") out.stdio = true;
    else if (a === "--tables") {
      out.tables = true;
      if (argv[i + 1] && !argv[i + 1].startsWith("--")) out.url = argv[++i];
    } else if (a === "--extract" && argv[i + 1]) {
      out.url = argv[++i];
    } else if (a === "--preset" && argv[i + 1]) {
      out.preset = argv[++i];
    } else if (a === "--fields" && argv[i + 1]) {
      out.fields = argv[++i];
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));

if (args.stdio) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed);
      const res = await handleMcpRequest(req);
      process.stdout.write(`${JSON.stringify(res)}\n`);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  });
} else {
  const preset = args.tables ? "tables" : args.preset;
  try {
    const out = args.url
      ? await fetchAndExtractUrl(args.url, { preset, fields: args.fields })
      : extractStructuredFromHtml({ html: CALIBRATED_SAMPLE_HTML, url: "https://example.com/pricing", preset, fields: args.fields });
    console.log(JSON.stringify(out, null, 2));
    process.exit(out.ok ? 0 : 1);
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err?.message || "Extraction error" }));
    process.exit(1);
  }
}
