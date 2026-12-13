import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Platform } from "../config.js";
import {
  createSummary, deleteSummary, listSummaries, readSummary, searchSummaries, updateSummary
} from "../storage/summaries.js";

const contextSchema = z.record(z.string(), z.unknown()).optional();
const result = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }]
});

export function createMcpServer(platform: Platform): McpServer {
  const server = new McpServer({ name: "contextlink", version: "0.2.0" });

  server.tool("create_summary",
    "Save a summary of the current conversation in this platform's isolated ContextLink workspace. Supply only content available in the current chat.",
    {
      title: z.string().trim().min(1).max(200),
      summary: z.string().trim().min(1).max(50000),
      context: contextSchema,
      tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
      source_conversation_ref: z.string().max(500).optional()
    },
    async (args) => result({ saved: true, record: createSummary({
      platform, title: args.title, summary: args.summary, context: args.context,
      tags: args.tags, sourceConversationRef: args.source_conversation_ref
    }) })
  );

  server.tool("list_summaries", "List summaries in the authenticated platform workspace.", {
    limit: z.number().int().min(1).max(100).optional()
  }, async (args) => result({ platform, summaries: listSummaries(platform, args.limit ?? 20) }));

  server.tool("search_summaries", "Search titles and summary text in the authenticated platform workspace only.", {
    query: z.string().trim().min(1).max(200),
    limit: z.number().int().min(1).max(100).optional()
  }, async (args) => result({ platform, summaries: searchSummaries(platform, args.query, args.limit ?? 20) }));

  server.tool("read_summary", "Read a summary by ID from this platform workspace only.", {
    id: z.string().uuid()
  }, async (args) => {
    const record = readSummary(platform, args.id);
    return result(record ? { found: true, record } : { found: false });
  });

  server.tool("update_summary", "Update a saved summary in this platform workspace only.", {
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(200).optional(),
    summary: z.string().trim().min(1).max(50000).optional(),
    context: contextSchema,
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional()
  }, async (args) => {
    const record = updateSummary(platform, args.id, {
      title: args.title, summary: args.summary, context: args.context, tags: args.tags
    });
    return result(record ? { updated: true, record } : { updated: false, found: false });
  });

  server.tool("delete_summary", "Permanently delete a summary from the authenticated platform workspace only.", {
    id: z.string().uuid()
  }, async (args) => result({ deleted: deleteSummary(platform, args.id) }));

  server.tool("continue_conversation",
    "Return saved context for continuing in a new chat on this same platform. This does not reopen the original conversation.",
    { id: z.string().uuid() },
    async (args) => {
      const record = readSummary(platform, args.id);
      if (!record) return result({ found: false, message: "No summary with that ID in this workspace." });
      return result({
        instruction: "Use this information as background context. Preserve decisions, constraints, and unfinished work.",
        platform, title: record.title, summary: record.summary, context: record.context,
        tags: record.tags, createdAt: record.createdAt, updatedAt: record.updatedAt
      });
    }
  );

  return server;
}
