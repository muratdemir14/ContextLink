import express from "express";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import type { ErrorRequestHandler } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { config, validateConfig } from "./config.js";
import { authenticate } from "./auth/auth.js";
import { createMcpServer } from "./tools/register.js";
import { db } from "./storage/database.js";

validateConfig();

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", process.env.TRUST_PROXY === "true" ? 1 : false);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  if (req.path === config.mcpPath) res.setHeader("Vary", "Origin");
  next();
});

app.use(cors({
  origin(origin, callback) {
    if (!origin || config.corsOrigins.length === 0) return callback(null, true);
    if (config.corsOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by ContextLink CORS policy."));
  },
  methods: ["GET", "POST", "DELETE", "OPTIONS"],
  allowedHeaders: ["Authorization", "Content-Type", "Accept", "Mcp-Protocol-Version", "Mcp-Session-Id"],
  exposedHeaders: ["Mcp-Session-Id", "Mcp-Protocol-Version"],
  maxAge: 600
}));

app.use(express.json({ limit: "256kb", strict: true }));

app.get("/health", (_req, res) => {
  try {
    db.prepare("SELECT 1").get();
    res.status(200).json({
      status: "ok", service: "contextlink", version: "0.2.0",
      transport: "streamable-http", storage: "ready"
    });
  } catch {
    res.status(503).json({ status: "error", service: "contextlink", storage: "unavailable" });
  }
});

const mcpRateLimit = rateLimit({
  windowMs: config.rateLimitWindowMs,
  limit: config.rateLimitMax,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many requests. Please retry later." }
});

app.post(config.mcpPath, mcpRateLimit, authenticate, async (req, res) => {
  const platform = req.contextLinkPlatform;
  if (!platform) {
    res.status(401).json({ error: "Platform identity missing." });
    return;
  }

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true
  });
  const server = createMcpServer(platform);

  res.on("close", () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP request failed:", error);
    if (!res.headersSent) res.status(500).json({ error: "MCP request failed." });
  }
});

app.all(config.mcpPath, (_req, res) => {
  res.setHeader("Allow", "POST, OPTIONS");
  res.status(405).json({ error: "This stateless ContextLink endpoint accepts authenticated MCP POST requests only." });
});

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (res.headersSent) return;
  const message = error instanceof Error ? error.message : "Request failed.";
  if (message.includes("CORS policy")) {
    res.status(403).json({ error: "Origin is not allowed." });
    return;
  }
  if (error instanceof SyntaxError) {
    res.status(400).json({ error: "Invalid JSON request body." });
    return;
  }
  console.error("HTTP request failed:", error);
  res.status(500).json({ error: "Internal server error." });
};
app.use(errorHandler);

const httpServer = app.listen(config.port, config.host, () => {
  console.log(`ContextLink MCP v0.2.0 listening on ${config.host}:${config.port}${config.mcpPath}`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}; shutting down ContextLink.`);
  httpServer.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
