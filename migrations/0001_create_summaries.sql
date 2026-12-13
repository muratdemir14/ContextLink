CREATE TABLE IF NOT EXISTS summaries (
  id TEXT PRIMARY KEY NOT NULL,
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
