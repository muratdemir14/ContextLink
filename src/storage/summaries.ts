import { randomUUID } from "node:crypto";
import { db } from "./database.js";
import type { Platform } from "../config.js";

export interface SummaryRecord {
  id: string; platform: Platform; title: string; summary: string;
  context: Record<string, unknown>; tags: string[];
  sourceConversationRef: string | null; createdAt: string; updatedAt: string;
}
interface DbRow {
  id: string; platform: Platform; title: string; summary: string;
  context_json: string; tags_json: string[] | string;
  source_conversation_ref: string | null; created_at: string; updated_at: string;
}
function mapRow(row: DbRow): SummaryRecord {
  return {
    id: row.id, platform: row.platform, title: row.title, summary: row.summary,
    context: JSON.parse(String(row.context_json)) as Record<string, unknown>,
    tags: JSON.parse(String(row.tags_json)) as string[],
    sourceConversationRef: row.source_conversation_ref,
    createdAt: row.created_at, updatedAt: row.updated_at
  };
}
export function createSummary(input: {
  platform: Platform; title: string; summary: string; context?: Record<string, unknown>;
  tags?: string[]; sourceConversationRef?: string;
}): SummaryRecord {
  const now = new Date().toISOString();
  const record: SummaryRecord = {
    id: randomUUID(), platform: input.platform, title: input.title.trim(),
    summary: input.summary.trim(), context: input.context ?? {}, tags: input.tags ?? [],
    sourceConversationRef: input.sourceConversationRef ?? null, createdAt: now, updatedAt: now
  };
  db.prepare(`INSERT INTO summaries
    (id, platform, title, summary, context_json, tags_json, source_conversation_ref, created_at, updated_at)
    VALUES (@id, @platform, @title, @summary, @context_json, @tags_json, @source_conversation_ref, @created_at, @updated_at)`)
    .run({ id: record.id, platform: record.platform, title: record.title, summary: record.summary,
      context_json: JSON.stringify(record.context), tags_json: JSON.stringify(record.tags),
      source_conversation_ref: record.sourceConversationRef, created_at: record.createdAt, updated_at: record.updatedAt });
  return record;
}
export function listSummaries(platform: Platform, limit = 20): SummaryRecord[] {
  return (db.prepare("SELECT * FROM summaries WHERE platform = ? ORDER BY updated_at DESC LIMIT ?")
    .all(platform, limit) as DbRow[]).map(mapRow);
}
export function searchSummaries(platform: Platform, query: string, limit = 20): SummaryRecord[] {
  const normalized = query.trim().toLocaleLowerCase("en");
  if (!normalized) return [];
  return (db.prepare(`SELECT * FROM summaries
    WHERE platform = ? AND instr(lower(title || ' ' || summary), ?) > 0
    ORDER BY updated_at DESC LIMIT ?`).all(platform, normalized, limit) as DbRow[]).map(mapRow);
}
export function readSummary(platform: Platform, id: string): SummaryRecord | undefined {
  const row = db.prepare("SELECT * FROM summaries WHERE platform = ? AND id = ?").get(platform, id) as DbRow | undefined;
  return row ? mapRow(row) : undefined;
}
export function updateSummary(platform: Platform, id: string, patch: {
  title?: string; summary?: string; context?: Record<string, unknown>; tags?: string[];
}): SummaryRecord | undefined {
  const existing = readSummary(platform, id);
  if (!existing) return undefined;
  const updated: SummaryRecord = {
    ...existing, title: patch.title?.trim() || existing.title,
    summary: patch.summary?.trim() || existing.summary, context: patch.context ?? existing.context,
    tags: patch.tags ?? existing.tags, updatedAt: new Date().toISOString()
  };
  db.prepare(`UPDATE summaries SET title = ?, summary = ?, context_json = ?, tags_json = ?, updated_at = ?
    WHERE id = ? AND platform = ?`).run(updated.title, updated.summary, JSON.stringify(updated.context),
      JSON.stringify(updated.tags), updated.updatedAt, id, platform);
  return updated;
}
export function deleteSummary(platform: Platform, id: string): boolean {
  return db.prepare("DELETE FROM summaries WHERE id = ? AND platform = ?").run(id, platform).changes === 1;
}
