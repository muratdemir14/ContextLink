import "dotenv/config";

export const config = {
  host: process.env.HOST ?? "0.0.0.0",
  port: Number.parseInt(process.env.PORT ?? "3000", 10),
  mcpPath: process.env.MCP_PATH ?? "/mcp",
  databasePath: process.env.DATABASE_PATH ?? "./data/contextlink.sqlite",
  nodeEnv: process.env.NODE_ENV ?? "development",
  corsOrigins: (process.env.CORS_ORIGINS ?? "").split(",").map((value) => value.trim()).filter(Boolean),
  rateLimitWindowMs: Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? "60000", 10),
  rateLimitMax: Number.parseInt(process.env.RATE_LIMIT_MAX ?? "120", 10),
  tokens: {
    chatgpt: process.env.CHATGPT_MCP_TOKEN?.trim() ?? "",
    claude: process.env.CLAUDE_MCP_TOKEN?.trim() ?? "",
    gemini: process.env.GEMINI_MCP_TOKEN?.trim() ?? ""
  }
} as const;

export type Platform = keyof typeof config.tokens;

export function validateConfig(): void {
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }
  if (!config.mcpPath.startsWith("/") || config.mcpPath.includes("?")) {
    throw new Error("MCP_PATH must be an absolute URL path.");
  }
  if (config.nodeEnv === "production") {
    const entries = Object.entries(config.tokens);
    if (entries.some(([, token]) => token.length < 32)) {
      throw new Error("Production requires a distinct random bearer token of at least 32 characters for every platform.");
    }
    if (new Set(entries.map(([, token]) => token)).size !== entries.length) {
      throw new Error("Each platform must use a different bearer token.");
    }
    if (config.corsOrigins.includes("*")) {
      throw new Error("Wildcard CORS is not allowed in production.");
    }
  }
}

export function platformForToken(token: string): Platform | undefined {
  const { createHash, timingSafeEqual } = requireCrypto();
  const candidate = createHash("sha256").update(token, "utf8").digest();
  for (const [platform, configured] of Object.entries(config.tokens) as [Platform, string][]) {
    if (!configured) continue;
    const expected = createHash("sha256").update(configured, "utf8").digest();
    if (timingSafeEqual(candidate, expected)) return platform;
  }
  return undefined;
}

function requireCrypto() {
  // Static node:crypto import is exposed through this helper to keep token
  // comparison synchronous and independent of request-controlled lengths.
  return cryptoModule;
}
import * as cryptoModule from "node:crypto";
