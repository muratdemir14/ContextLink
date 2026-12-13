import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { config } from "./config.js";
import { authenticate } from "./auth/auth.js";
import { createMcpServer } from "./tools/register.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => res.json({
  status: "ok", service: "contextlink", version: "0.1.0", transport: "streamable-http"
}));

app.post(config.mcpPath, authenticate, async (req, res) => {
  const platform = req.contextLinkPlatform;
  if (!platform) { res.status(401).json({ error: "Platform identity missing" }); return; }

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
    if (!res.headersSent) res.status(500).json({ error: "MCP request failed" });
  }
});

app.all(config.mcpPath, (_req, res) => res.status(405).json({
  error: "Use an authenticated MCP POST request."
}));

app.listen(config.port, config.host, () => {
  console.log(`ContextLink MCP listening at http://${config.host}:${config.port}${config.mcpPath}`);
});
