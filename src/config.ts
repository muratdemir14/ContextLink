import "dotenv/config";

export const config = {
  host: process.env.HOST ?? "0.0.0.0",
  port: Number.parseInt(process.env.PORT ?? "3000", 10),
  mcpPath: process.env.MCP_PATH ?? "/mcp",
  databasePath: process.env.DATABASE_PATH ?? "./data/contextlink.sqlite",
  nodeEnv: process.env.NODE_ENV ?? "development",
  tokens: {
    chatgpt: process.env.CHATGPT_MCP_TOKEN?.trim() ?? "",
    claude: process.env.CLAUDE_MCP_TOKEN?.trim() ?? "",
    gemini: process.env.GEMINI_MCP_TOKEN?.trim() ?? ""
  }
} as const;

export type Platform = keyof typeof config.tokens;

export function platformForToken(token: string): Platform | undefined {
  const entries = Object.entries(config.tokens) as [Platform, string][];
  return entries.find(([, configured]) => configured.length > 0 && configured === token)?.[0];
}
