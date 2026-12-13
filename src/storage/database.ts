import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { config } from "../config.js";

const dbPath = resolve(config.databasePath);
mkdirSync(dirname(dbPath), { recursive: true });

// Declare the public type explicitly so declaration emit does not need to
// infer and expose a type from the external better-sqlite3 package.
export const db: Database.Database = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

db.exec(`
  CREATE TABLE IF NOT EXISTS summaries (
    id TEXT PRIMARY KEY,
    platform TEXT NOT NULL CHECK (platform IN ('chatgpt', 'claude', 'gemini')),
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    context_json TEXT NOT NULL DEFAULT '{}',
    tags_json TEXT NOT NULL DEFAULT '[]',
    source_conversation_ref TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_summaries_platform_updated
    ON summaries(platform, updated_at DESC);
`);
