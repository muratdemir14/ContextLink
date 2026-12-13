# ContextLink

**One context workflow. Three isolated AI platforms.**

ContextLink is a remote Model Context Protocol (MCP) server for creating, finding, reading, updating, and restoring conversation summaries in separate ChatGPT, Claude, and Gemini workspaces.

> **Status: early development — v0.1.0.** This repository contains the first server foundation. It is not yet a published, production-ready integration for any provider.

## How it works

1. A user asks the connected AI to save the current conversation.
2. The AI summarizes the conversation content it can actually access and calls `create_summary`.
3. ContextLink stores the supplied summary in the authenticated platform's isolated workspace.
4. In a later chat on the same platform, the AI calls `list_summaries` / `read_summary` / `continue_conversation` and uses the returned context.

MCP does **not** grant access to hidden chat history. The AI must supply conversation content that is available in its current context. Restoring a summary gives the new chat background context; it does not reopen the original chat.

## Architecture

- One TypeScript MCP server using Streamable HTTP.
- Three independent platform identities: `chatgpt`, `claude`, and `gemini`.
- Platform identity is derived from the credential, never from a tool argument.
- SQLite is the initial development storage adapter.
- Docker and Docker Compose files are included for deployment experiments.

## MCP tools

| Tool | Description |
|---|---|
| `create_summary` | Save a conversation summary and structured context |
| `list_summaries` | List summaries in the authenticated workspace |
| `read_summary` | Read one summary by ID |
| `update_summary` | Update a saved summary |
| `continue_conversation` | Return context for a new conversation |

## Repository layout

```text
src/
  auth/          Credential-to-platform identity
  storage/       SQLite schema and summary operations
  tools/         MCP tool registration
  config.ts      Environment configuration
  index.ts       Streamable HTTP server
tests/           Contract tests
docs/             Architecture and security notes
.github/workflows/ci.yml
```

## Run locally

Requirements: Node.js 22+ and npm.

```bash
npm install
cp .env.example .env
```

Set three different, long random values in `.env` for `CHATGPT_MCP_TOKEN`, `CLAUDE_MCP_TOKEN`, and `GEMINI_MCP_TOKEN`, then run:

```bash
npm run dev
```

- Health: `http://localhost:3000/health`
- MCP endpoint: `http://localhost:3000/mcp`

## Important integration and storage limitations

The current bearer-token middleware is a **development authentication adapter**, not the final OAuth 2.1 authorization flow expected by hosted MCP clients. Do not expose it as a public service or use the example credentials in production.

Also, ContextLink cannot write directly into ChatGPT, Claude, or Gemini private cloud file areas merely because an MCP connection exists. This version stores data in its configured database and isolates records by platform. Provider-owned cloud storage access requires a provider-supported API and explicit authorization; it must not be assumed.

Before public release, implement OAuth 2.1, user-level tenancy, token revocation and rotation, durable encrypted storage, backups, rate limiting, audit logging, and provider-specific connection verification.

## Development commands

```bash
npm run typecheck
npm test
npm run build
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/SECURITY.md](docs/SECURITY.md).

## License

MIT — see [LICENSE](LICENSE).
