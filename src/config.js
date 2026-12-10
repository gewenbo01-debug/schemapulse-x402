/**
 * Configuration & constants for SchemaPulse x402.
 */

export const SERVICE_ID = "schemapulse-x402";
export const SERVICE_NAME = "SchemaPulse x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://schemapulse.psyverse.fun";
export const REPO_URL = "https://github.com/gewenbo01-debug/schemapulse-x402";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";
export const TRACKER_SCRIPT = "https://dashboard.psyverse.fun/tracker.js";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.SCHEMAPULSE_LICENSE_SECRET || "schemapulse-x402-sovereign-extract-secret-2026";

export const PRICING = {
  extractJsonAtomic: "10000", // $0.01 USDC on Base
  extractJsonUsd: "0.01",
  extractorPackAtomic: "500000", // $0.50 USDC on Base (instant code + schema pack)
  extractorPackUsd: "0.50",
  kitUsd: 19,
  kitMinAtomic: 19000000n, // $19.00 USDC/USDT
  bundleUsd: 59,
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    id: "base",
    name: "Base Mainnet",
    chainId: 8453,
    rpc: process.env.BASE_RPC_URL || "https://mainnet.base.org",
    explorer: "https://basescan.org/tx/",
    tokens: {
      USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    },
  },
  arbitrum: {
    id: "arbitrum",
    name: "Arbitrum One",
    chainId: 42161,
    rpc: process.env.ARBITRUM_RPC_URL || "https://arb1.arbitrum.io/rpc",
    explorer: "https://arbiscan.io/tx/",
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
  },
  polygon: {
    id: "polygon",
    name: "Polygon PoS",
    chainId: 137,
    rpc: process.env.POLYGON_RPC_URL || "https://polygon-bor-rpc.publicnode.com",
    explorer: "https://polygonscan.com/tx/",
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
  },
  ethereum: {
    id: "ethereum",
    name: "Ethereum Mainnet",
    chainId: 1,
    rpc: process.env.ETH_RPC_URL || "https://ethereum-rpc.publicnode.com",
    explorer: "https://etherscan.io/tx/",
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
  },
  optimism: {
    id: "optimism",
    name: "Optimism",
    chainId: 10,
    rpc: process.env.OPTIMISM_RPC_URL || "https://mainnet.optimism.io",
    explorer: "https://optimistic.etherscan.io/tx/",
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
  },
};

export const GUIDE_SLUGS = [
  "firecrawl-diffbot-free-alternative",
  "html-table-to-json-without-llm",
  "json-ld-product-pricing-extraction",
  "ssrf-safe-web-scraper-nodejs",
  "cut-rag-scraping-token-cost-97-percent",
];
