# SchemaPulse x402

Zero-API-key deterministic **Web-to-JSON Schema Extractor**, **HTML Table Parser**, **Token-Savings Telemetry**, and **Tailored Scraper Codegen** via **Remote MCP**, **CLI (`stdio`)**, **x402 Base USDC**, and **$19 Source Kit**.

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-schemapulse-x402-841a2bd8/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-schemapulse-x402-841a2bd8)

## Links
- **Live App:** [schemapulse.psyverse.fun](https://schemapulse.psyverse.fun)
- **All-in-One Bundle:** [sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)
- **GitHub:** [github.com/gewenbo01-debug/schemapulse-x402](https://github.com/gewenbo01-debug/schemapulse-x402)
- **Glama MCP:** [glama.ai/mcp/connectors/io.github.gewenbo01-debug/schemapulse-x402](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/schemapulse-x402)

## Quick Start (MCP & CLI)

```json
{
  "mcpServers": {
    "schemapulse": {
      "url": "https://schemapulse.psyverse.fun/mcp"
    }
  }
}
```

```bash
# Local stdio MCP server
npx -y github:gewenbo01-debug/schemapulse-x402 --stdio

# Extract structured JSON & token-savings metrics from any public URL
npx -y github:gewenbo01-debug/schemapulse-x402 --extract https://sovereign-ai.psyverse.fun --preset auto
```

## Endpoints
- `GET /api/sample/extract` — Free calibrated JSON-LD + table + pricing extraction sample
- `GET /api/inspect?url=...&preset=auto` — Free live SSRF-safe structured extraction
- `GET/POST /api/extract-json` — **$0.01 Base USDC (x402)** full schema extraction
- `GET/POST /api/extractor-pack` — **$0.50 Base USDC (x402)** instant tailored Node.js + Python scraper code & JSON Schema contract
- `POST /mcp` — Streamable HTTP MCP server (4 read-only annotated tools)
- `POST /api/verify-tx` — 5-chain USDC/USDT verification for the `$19` 8-file `schemapulse-extraction-kit-v1.0.zip`

Part of the [Psyverse](https://psyverse.fun) portfolio by [Gewenbo](https://psyverse.fun) (`gewenbo.eth`).
