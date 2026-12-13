import { afterAll, describe, expect, it } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";

process.env.DATABASE_PATH = join(tmpdir(), `contextlink-test-${randomUUID()}.sqlite`);
process.env.CHATGPT_MCP_TOKEN = "chatgpt-test-token-that-is-long-enough-0001";
process.env.CLAUDE_MCP_TOKEN = "claude-test-token-that-is-long-enough-0002";
process.env.GEMINI_MCP_TOKEN = "gemini-test-token-that-is-long-enough-0003";

const storage = await import("../src/storage/summaries.js");
const { db } = await import("../src/storage/database.js");
const { platformForToken } = await import("../src/config.js");

afterAll(() => db.close());

describe("ContextLink storage and isolation", () => {
  it("maps each credential to exactly one platform", () => {
    expect(platformForToken(process.env.CHATGPT_MCP_TOKEN!)).toBe("chatgpt");
    expect(platformForToken(process.env.CLAUDE_MCP_TOKEN!)).toBe("claude");
    expect(platformForToken(process.env.GEMINI_MCP_TOKEN!)).toBe("gemini");
    expect(platformForToken("not-a-valid-token")).toBeUndefined();
  });

  it("creates, searches, updates and deletes records", () => {
    const record = storage.createSummary({
      platform: "chatgpt", title: "ContextLink release plan",
      summary: "Implement isolated workspaces and persistent conversation restore.",
      context: { milestone: "MVP" }, tags: ["release", "mcp"]
    });
    expect(record.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(storage.readSummary("chatgpt", record.id)?.title).toBe("ContextLink release plan");
    expect(storage.searchSummaries("chatgpt", "persistent")).toHaveLength(1);
    expect(storage.listSummaries("chatgpt")).toHaveLength(1);
    const updated = storage.updateSummary("chatgpt", record.id, { title: "Updated release plan" });
    expect(updated?.title).toBe("Updated release plan");
    expect(storage.deleteSummary("chatgpt", record.id)).toBe(true);
    expect(storage.readSummary("chatgpt", record.id)).toBeUndefined();
  });

  it("prevents one platform from reading, changing or deleting another platform record", () => {
    const record = storage.createSummary({
      platform: "claude", title: "Private Claude context", summary: "This stays in Claude."
    });
    expect(storage.listSummaries("gemini")).toHaveLength(0);
    expect(storage.searchSummaries("gemini", "Claude")).toHaveLength(0);
    expect(storage.readSummary("gemini", record.id)).toBeUndefined();
    expect(storage.updateSummary("gemini", record.id, { title: "Attempted overwrite" })).toBeUndefined();
    expect(storage.deleteSummary("gemini", record.id)).toBe(false);
    expect(storage.readSummary("claude", record.id)?.title).toBe("Private Claude context");
  });
});