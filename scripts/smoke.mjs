import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const secrets = {
  CHATGPT_MCP_TOKEN: "chatgpt-smoke-test-token-0123456789abcdef0123456789abcdef",
  CLAUDE_MCP_TOKEN: "claude-smoke-test-token-0123456789abcdef0123456789abcdef",
  GEMINI_MCP_TOKEN: "gemini-smoke-test-token-0123456789abcdef0123456789abcdef"
};

const probe = createServer();
await new Promise((resolve, reject) => {
  probe.once("error", reject);
  probe.listen(0, "127.0.0.1", resolve);
});
const address = probe.address();
if (!address || typeof address === "string") throw new Error("Could not reserve a test port.");
const port = address.port;
await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));

const dataDir = mkdtempSync(join(tmpdir(), "contextlink-smoke-"));
const child = spawn(process.execPath, ["dist/index.js"], {
  env: {
    ...process.env,
    ...secrets,
    NODE_ENV: "production",
    HOST: "127.0.0.1",
    PORT: String(port),
    DATABASE_PATH: join(dataDir, "contextlink.sqlite"),
    CORS_ORIGINS: ""
  },
  stdio: ["ignore", "pipe", "pipe"]
});

let output = "";
child.stdout.setEncoding("utf8").on("data", (chunk) => { output += chunk; });
child.stderr.setEncoding("utf8").on("data", (chunk) => { output += chunk; });

try {
  const base = `http://127.0.0.1:${port}`;
  let healthy = false;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (child.exitCode !== null) throw new Error(`Server exited early.\n${output}`);
    try {
      const response = await fetch(`${base}/health`);
      if (response.ok) {
        const body = await response.json();
        if (body.status !== "ok" || body.storage !== "ready") {
          throw new Error("Health endpoint returned an unexpected response.");
        }
        healthy = true;
        break;
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes("unexpected response")) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 125));
  }
  if (!healthy) throw new Error(`Server did not become healthy.\n${output}`);

  const unauthenticated = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {
      protocolVersion: "2025-06-18", capabilities: {},
      clientInfo: { name: "contextlink-smoke-test", version: "1.0.0" }
    } })
  });
  if (unauthenticated.status !== 401) {
    throw new Error(`Expected unauthenticated MCP request to return 401; got ${unauthenticated.status}.`);
  }

  const initialized = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json, text/event-stream",
      "Authorization": `Bearer ${secrets.CHATGPT_MCP_TOKEN}`
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "initialize", params: {
      protocolVersion: "2025-06-18", capabilities: {},
      clientInfo: { name: "contextlink-smoke-test", version: "1.0.0" }
    } })
  });
  if (!initialized.ok) {
    throw new Error(`Authenticated MCP initialize failed: HTTP ${initialized.status}. ${await initialized.text()}`);
  }
  const payload = await initialized.json();
  if (payload.jsonrpc !== "2.0" || payload.result?.serverInfo?.name !== "contextlink") {
    throw new Error(`Unexpected MCP initialize response: ${JSON.stringify(payload)}`);
  }

  console.log("ContextLink HTTP smoke test passed: health, auth rejection, and MCP initialize.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  child.kill("SIGTERM");
  await new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    child.once("exit", resolve);
    setTimeout(resolve, 3000).unref();
  });
  rmSync(dataDir, { recursive: true, force: true });
}
