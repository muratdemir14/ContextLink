import { createMcpHandler } from "agents/mcp/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { D1Database, ExecutionContext } from "@cloudflare/workers-types";

type Platform = "chatgpt" | "claude" | "gemini";

interface Env {
  DB: D1Database;
  CHATGPT_MCP_TOKEN: string;
  CLAUDE_MCP_TOKEN: string;
  GEMINI_MCP_TOKEN: string;
}

interface SummaryRow {
  id: string;
  platform: Platform;
  title: string;
  summary: string;
  context_json: string;
  tags_json: string;
  source_conversation_ref: string | null;
  created_at: string;
  updated_at: string;
}

interface SummaryRecord {
  id: string;
  platform: Platform;
  title: string;
  summary: string;
  context: Record<string, unknown>;
  tags: string[];
  sourceConversationRef: string | null;
  createdAt: string;
  updatedAt: string;
}

function platformFromRequest(request: Request, env: Env): Platform | null {
  const match = request.headers.get("Authorization")?.match(/^Bearer\s+([^\s]+)$/i);
  if (!match?.[1]) return null;

  const supplied = match[1];
  const credentials: Array<[Platform, string]> = [
    ["chatgpt", env.CHATGPT_MCP_TOKEN],
    ["claude", env.CLAUDE_MCP_TOKEN],
    ["gemini", env.GEMINI_MCP_TOKEN]
  ];

  for (const [platform, expected] of credentials) {
    if (!expected || supplied.length !== expected.length) continue;
    let diff = 0;
    for (let i = 0; i < supplied.length; i++) {
      diff |= supplied.charCodeAt(i) ^ expected.charCodeAt(i);
    }
    if (diff === 0) return platform;
  }
  return null;
}

function mapRow(row: SummaryRow): SummaryRecord {
  return {
    id: row.id,
    platform: row.platform,
    title: row.title,
    summary: row.summary,
    context: JSON.parse(row.context_json) as Record<string, unknown>,
    tags: JSON.parse(row.tags_json) as string[],
    sourceConversationRef: row.source_conversation_ref,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function textResult(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

function createServer(platform: Platform, db: D1Database) {
  const server = new McpServer({ name: "contextlink", version: "0.3.0" });

  server.registerTool("create_summary", {
    description: "Save a summary of the current conversation in this platform's isolated ContextLink workspace. Supply only content available in the current chat.",
    inputSchema: {
      title: z.string().trim().min(1).max(200),
      summary: z.string().trim().min(1).max(50000),
      context: z.record(z.string(), z.unknown()).optional(),
      tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
      source_conversation_ref: z.string().max(500).optional()
    }
  }, async (args) => {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const context = args.context ?? {};
    const tags = args.tags ?? [];
    await db.prepare(`INSERT INTO summaries
      (id, platform, title, summary, context_json, tags_json, source_conversation_ref, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, platform, args.title, args.summary, JSON.stringify(context), JSON.stringify(tags),
        args.source_conversation_ref ?? null, now, now).run();

    return textResult({
      saved: true,
      record: {
        id, platform, title: args.title, summary: args.summary, context, tags,
        sourceConversationRef: args.source_conversation_ref ?? null,
        createdAt: now, updatedAt: now
      }
    });
  });

  server.registerTool("list_summaries", {
    description: "List summaries in the authenticated platform workspace.",
    inputSchema: { limit: z.number().int().min(1).max(100).optional() }
  }, async ({ limit }) => {
    const result = await db.prepare(
      "SELECT * FROM summaries WHERE platform = ? ORDER BY updated_at DESC LIMIT ?"
    ).bind(platform, limit ?? 20).all<SummaryRow>();
    return textResult({ platform, summaries: (result.results ?? []).map(mapRow) });
  });

  server.registerTool("search_summaries", {
    description: "Search titles and summary text in the authenticated platform workspace only.",
    inputSchema: {
      query: z.string().trim().min(1).max(200),
      limit: z.number().int().min(1).max(100).optional()
    }
  }, async ({ query, limit }) => {
    const normalized = query.trim().toLocaleLowerCase("en");
    const result = await db.prepare(`SELECT * FROM summaries
      WHERE platform = ? AND instr(lower(title || ' ' || summary), ?) > 0
      ORDER BY updated_at DESC LIMIT ?`).bind(platform, normalized, limit ?? 20).all<SummaryRow>();
    return textResult({ platform, summaries: (result.results ?? []).map(mapRow) });
  });

  server.registerTool("read_summary", {
    description: "Read a summary by ID from this platform workspace only.",
    inputSchema: { id: z.string().uuid() }
  }, async ({ id }) => {
    const row = await db.prepare("SELECT * FROM summaries WHERE platform = ? AND id = ?")
      .bind(platform, id).first<SummaryRow>();
    return textResult(row ? { found: true, record: mapRow(row) } : { found: false });
  });

  server.registerTool("update_summary", {
    description: "Update a saved summary in this platform workspace only.",
    inputSchema: {
      id: z.string().uuid(),
      title: z.string().trim().min(1).max(200).optional(),
      summary: z.string().trim().min(1).max(50000).optional(),
      context: z.record(z.string(), z.unknown()).optional(),
      tags: z.array(z.string().trim().min(1).max(40)).max(20).optional()
    }
  }, async ({ id, title, summary, context, tags }) => {
    const row = await db.prepare("SELECT * FROM summaries WHERE platform = ? AND id = ?")
      .bind(platform, id).first<SummaryRow>();
    if (!row) return textResult({ updated: false, found: false });

    const previous = mapRow(row);
    const updated = {
      ...previous,
      title: title ?? previous.title,
      summary: summary ?? previous.summary,
      context: context ?? previous.context,
      tags: tags ?? previous.tags,
      updatedAt: new Date().toISOString()
    };
    await db.prepare(`UPDATE summaries SET title = ?, summary = ?, context_json = ?, tags_json = ?, updated_at = ?
      WHERE id = ? AND platform = ?`)
      .bind(updated.title, updated.summary, JSON.stringify(updated.context), JSON.stringify(updated.tags),
        updated.updatedAt, id, platform).run();
    return textResult({ updated: true, record: updated });
  });

  server.registerTool("delete_summary", {
    description: "Permanently delete a summary from the authenticated platform workspace only.",
    inputSchema: { id: z.string().uuid() }
  }, async ({ id }) => {
    const result = await db.prepare("DELETE FROM summaries WHERE id = ? AND platform = ?")
      .bind(id, platform).run();
    return textResult({ deleted: (result.meta.changes ?? 0) === 1 });
  });

  server.registerTool("continue_conversation", {
    description: "Return saved context for continuing in a new chat on this same platform. This does not reopen the original conversation.",
    inputSchema: { id: z.string().uuid() }
  }, async ({ id }) => {
    const row = await db.prepare("SELECT * FROM summaries WHERE platform = ? AND id = ?")
      .bind(platform, id).first<SummaryRow>();
    if (!row) return textResult({ found: false, message: "No summary with that ID in this workspace." });
    const record = mapRow(row);
    return textResult({
      instruction: "Use this information as background context. Preserve decisions, constraints, and unfinished work.",
      platform, title: record.title, summary: record.summary, context: record.context,
      tags: record.tags, createdAt: record.createdAt, updatedAt: record.updatedAt
    });
  });


  server.registerTool("continue_conversation_by_name", {
    description: "Find a saved conversation by its exact or partial title in this platform workspace and return its context for a new chat.",
    inputSchema: {
      name: z.string().trim().min(1).max(200)
    }
  }, async ({ name }) => {
    const row = await db.prepare(`SELECT * FROM summaries
      WHERE platform = ? AND lower(title) = lower(?)
      ORDER BY updated_at DESC LIMIT 1`).bind(platform, name.trim()).first<SummaryRow>();
    if (!row) {
      const matches = await db.prepare(`SELECT id, title, updated_at FROM summaries
        WHERE platform = ? AND instr(lower(title), lower(?)) > 0
        ORDER BY updated_at DESC LIMIT 10`).bind(platform, name.trim()).all<{id:string;title:string;updated_at:string}>();
      return textResult({ found: false, matches: matches.results ?? [] });
    }
    const record = mapRow(row);
    return textResult({
      found: true,
      instruction: "Continue using this saved conversation context. Preserve prior decisions, constraints, and unfinished work.",
      id: record.id, title: record.title, summary: record.summary, context: record.context,
      tags: record.tags, createdAt: record.createdAt, updatedAt: record.updatedAt
    });
  });

  server.registerTool("export_summary", {
    description: "Export a saved conversation summary as Markdown, plain text, or JSON content that the AI client can present as a file.",
    inputSchema: {
      id: z.string().uuid(),
      format: z.enum(["md", "txt", "json"])
    }
  }, async ({ id, format }) => {
    const row = await db.prepare("SELECT * FROM summaries WHERE platform = ? AND id = ?")
      .bind(platform, id).first<SummaryRow>();
    if (!row) return textResult({ exported: false, found: false });
    const record = mapRow(row);
    const safeName = record.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "context";
    let content: string;
    if (format === "json") {
      content = JSON.stringify(record, null, 2);
    } else if (format === "txt") {
      content = [record.title, "", record.summary, "", "Context:", JSON.stringify(record.context, null, 2), "", "Tags: " + record.tags.join(", ")].join("\\n");
    } else {
      content = ["# " + record.title, "", record.summary, "", "## Context", "```json", JSON.stringify(record.context, null, 2), "```", "", "## Tags", record.tags.map(tag => "- " + tag).join("\\n")].join("\\n");
    }
    return {
      content: [
        { type: "text" as const, text: JSON.stringify({ exported: true, filename: safeName + "." + format, mimeType: format === "json" ? "application/json" : format === "md" ? "text/markdown" : "text/plain" }) },
        { type: "text" as const, text: content }
      ]
    };
  });
\n  return server;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      try {
        await env.DB.prepare("SELECT 1").first();
        return Response.json({ status: "ok", service: "contextlink", version: "0.3.0", transport: "streamable-http", storage: "ready" });
      } catch {
        return Response.json({ status: "error", service: "contextlink", storage: "unavailable" }, { status: 503 });
      }
    }

    if (url.pathname !== "/mcp") return new Response("Not found", { status: 404 });
    const platform = platformFromRequest(request, env);
    if (!platform) {
      return Response.json(
        { error: "A valid platform bearer credential is required." },
        { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="ContextLink"' } }
      );
    }

    const handler = createMcpHandler(() => createServer(platform, env.DB), {
      route: "/mcp",
      responseMode: "json",
      legacy: "reject",
      corsOptions: false
    });
    return handler(request, env, ctx as unknown as Parameters<typeof handler>[2]);
  }
};
