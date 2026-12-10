/**
 * x402 Payment Required (v2 + v1 normalized) verification & settlement via PayAI Facilitator on Base Mainnet.
 */

import { BASE_USDC_ADDRESS, FACILITATOR_URL, PAYMENT_PORTAL, PAY_TO_ADDRESS } from "./config.js";

export function buildPaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
    scheme: "exact",
    network: "eip155:8453",
    amount: String(amountAtomic),
    asset: BASE_USDC_ADDRESS,
    payTo: PAY_TO_ADDRESS,
    maxTimeoutSeconds: 120,
    extra: {
      name: "USD Coin",
      version: "2",
      resource: resourceUrl,
      description,
    },
  };
}

export function buildPaymentRequiredBody({
  amountAtomic,
  resourceUrl,
  description,
  routePath = "/api/extract-json",
}) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  const isPack = routePath.includes("extractor-pack");

  return {
    x402Version: 2,
    error: "Payment Required",
    message: `This endpoint requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json",
    },
    accepts: [requirements],
    extensions: {
      bazaar: {
        name: "SchemaPulse x402",
        discoverable: true,
        category: "data",
        tags: [
          "web-scraping",
          "html-to-json",
          "json-ld",
          "table-extraction",
          "firecrawl-alternative",
          "structured-data",
          "base-usdc",
          "mcp",
          "x402",
        ],
        info: {
          input: {
            type: "http",
            method: "GET",
            queryParams: isPack
              ? { url: "https://sovereign-ai.psyverse.fun", preset: "auto" }
              : { url: "https://sovereign-ai.psyverse.fun", preset: "auto", fields: "title,h1" },
            headers: { "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)" },
          },
          output: {
            type: "json",
            example: isPack
              ? {
                  ok: true,
                  packVersion: "1.0.0",
                  summary: { tokenReductionPct: 96.4, llmSavingsPer1kPagesUsd: 18.2 },
                  deliverables: { "extractor.mjs": "...", "extractor.py": "..." },
                }
              : {
                  ok: true,
                  score: 95,
                  grade: "A",
                  telemetry: { tokenReductionPct: 96.4, tokensSaved: 6200 },
                },
          },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                method: { type: "string", const: "GET" },
                queryParams: {
                  type: "object",
                  properties: {
                    url: { type: "string", format: "uri", description: "Public http(s) URL to extract structured JSON from" },
                    preset: {
                      type: "string",
                      description: "auto, product, pricing, article, tables, or contacts",
                    },
                    ...(isPack
                      ? {}
                      : { fields: { type: "string", description: "Optional comma-separated custom selectors (e.g. title,h1,meta[name=description])" } }),
                  },
                },
              },
              required: ["method"],
            },
            output: {
              type: "object",
              properties: { type: { type: "string", const: "json" }, example: { type: "object" } },
            },
          },
        },
      },
    },
    links: {
      paymentPortal: PAYMENT_PORTAL,
      facilitator: FACILITATOR_URL,
    },
  };
}

export function encodeBase64Json(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function extractPaymentHeader(headers = {}) {
  const normalized = {};
  for (const [k, v] of Object.entries(headers || {})) {
    normalized[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
  }
  const rawV2 = normalized["payment-signature"] || "";
  const rawV1 = normalized["x-payment"] || "";
  const raw = rawV2 || rawV1;
  if (!raw || typeof raw !== "string") return null;
  try {
    const trimmed = raw.trim();
    const jsonText = trimmed.startsWith("{")
      ? trimmed
      : Buffer.from(trimmed, "base64").toString("utf8");
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== "object") return null;
    if (!parsed.x402Version && rawV1 && !rawV2) {
      return { ...parsed, x402Version: 1 };
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildV1PaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
    scheme: "exact",
    network: "base",
    maxAmountRequired: String(amountAtomic),
    resource: resourceUrl,
    description,
    mimeType: "application/json",
    payTo: PAY_TO_ADDRESS,
    maxTimeoutSeconds: 120,
    asset: BASE_USDC_ADDRESS,
    extra: {
      name: "USD Coin",
      version: "2",
    },
  };
}

function normalizePaymentPayload(paymentPayload, requirements) {
  if (!paymentPayload || typeof paymentPayload !== "object") return paymentPayload;
  const version = Number(paymentPayload.x402Version || (paymentPayload.network === "base" ? 1 : 2));
  if (version === 1) {
    return { ...paymentPayload, x402Version: 1 };
  }
  const hasFullAccepted =
    paymentPayload.accepted &&
    paymentPayload.accepted.network &&
    paymentPayload.accepted.amount &&
    paymentPayload.accepted.payTo;
  if (hasFullAccepted) return paymentPayload;
  return {
    ...paymentPayload,
    x402Version: 2,
    accepted: {
      ...requirements,
      ...(paymentPayload.accepted || {}),
      amount: String(paymentPayload.accepted?.amount || requirements.amount),
    },
  };
}

export async function verifyAndSettleX402({
  headers,
  amountAtomic,
  resourceUrl,
  description,
  routePath,
  preVerifyFn,
  fetchFn = fetch,
}) {
  const challengeBody = buildPaymentRequiredBody({
    amountAtomic,
    resourceUrl,
    description,
    routePath,
  });
  const paymentPayload = extractPaymentHeader(headers);

  if (!paymentPayload) {
    return {
      paid: false,
      status: 402,
      headers: {
        "PAYMENT-REQUIRED": encodeBase64Json(challengeBody),
        "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
      },
      body: challengeBody,
    };
  }

  if (typeof preVerifyFn === "function") {
    const preCheck = await preVerifyFn();
    if (preCheck && preCheck.ok === false) {
      return {
        paid: false,
        status: preCheck.status || 400,
        headers: {},
        body: { ok: false, error: preCheck.error || "Invalid request input before settlement" },
      };
    }
  }

  const v2Requirements = buildPaymentRequirements({
    amountAtomic,
    resourceUrl,
    description,
  });
  const normalizedPayload = normalizePaymentPayload(paymentPayload, v2Requirements);
  const version = Number(normalizedPayload.x402Version || (normalizedPayload.network === "base" ? 1 : 2));
  const paymentRequirements =
    version === 1
      ? buildV1PaymentRequirements({ amountAtomic, resourceUrl, description })
      : v2Requirements;

  try {
    const verifyRes = await fetchFn(`${FACILITATOR_URL}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        x402Version: version,
        paymentPayload: normalizedPayload,
        paymentRequirements,
      }),
    });
    const verifyJson = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok || !verifyJson.isValid) {
      return {
        paid: false,
        status: 402,
        headers: {
          "PAYMENT-REQUIRED": encodeBase64Json(challengeBody),
          "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
        },
        body: {
          ...challengeBody,
          error: "Payment verification failed",
          invalidReason: verifyJson.invalidReason || verifyJson.error || `HTTP ${verifyRes.status}`,
        },
      };
    }

    const settleRes = await fetchFn(`${FACILITATOR_URL}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        x402Version: version,
        paymentPayload: normalizedPayload,
        paymentRequirements,
      }),
    });
    const settleJson = await settleRes.json().catch(() => ({}));
    if (!settleRes.ok || settleJson.success === false) {
      return {
        paid: false,
        status: 402,
        headers: {
          "PAYMENT-REQUIRED": encodeBase64Json(challengeBody),
          "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
        },
        body: {
          ...challengeBody,
          error: "Payment settlement failed",
          invalidReason: settleJson.errorReason || settleJson.error || `HTTP ${settleRes.status}`,
        },
      };
    }

    const encodedReceipt = encodeBase64Json({
      success: true,
      transaction: settleJson.transaction || settleJson.txHash || "",
      network: "eip155:8453",
      payer: settleJson.payer || verifyJson.payer || "",
    });
    return {
      paid: true,
      payer: settleJson.payer || verifyJson.payer || "",
      transaction: settleJson.transaction || settleJson.txHash || "",
      headers: {
        "PAYMENT-RESPONSE": encodedReceipt,
        "X-PAYMENT-RESPONSE": encodedReceipt,
        "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
      },
    };
  } catch (err) {
    return {
      paid: false,
      status: 502,
      headers: {},
      body: { ok: false, error: `Facilitator unreachable: ${err?.message || "network error"}` },
    };
  }
}
