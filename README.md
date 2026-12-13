# ContextLink

**One context workflow. Three isolated AI platforms.**

ContextLink is a remote Model Context Protocol (MCP) server for saving, searching, updating, deleting, and restoring conversation summaries in separate ChatGPT, Claude, and Gemini workspaces.

> **Status: working server foundation — v0.2.0.** The Streamable HTTP MCP endpoint, platform-scoped tools, SQLite persistence, bearer authentication, rate limiting, health checks, and CI are implemented. Public OAuth-based provider onboarding and a managed production deployment are not yet complete.

## How it works

1. A user asks the connected AI to save the current conversation.
2. The AI summarizes only conversation content available to it and calls create_summary.
3. ContextLink stores the supplied summary in the workspace selected by the authenticated platform credential.
4. In a later chat on the same platform, the AI calls list_summaries, search_summaries, read_summary, or continue_conversation.
5. The returned information becomes context for the new chat.

MCP does **not** grant access to hidden chat history. The AI must supply content it can actually access. Restoring a summary gives the new chat background context; it does not reopen the original conversation or write into a provider's private cloud storage.

## Implemented MCP tools

| Tool | Purpose |
|---|---|
| create_summary | Save a summary and structured context |
| list_summaries | List records in the authenticated platform workspace |
| search_summaries | Search titles and summary text |
| read_summary | Read one record by UUID |
| update_summary | Update a record |
| delete_summary | Permanently delete a record |
| continue_conversation | Return context for a new chat |

Every operation receives its platform identity from server-side authentication. A tool caller cannot choose or override the platform in tool arguments.

## Run locally

Requirements: Node.js 22+ and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

Set three different random values in .env. For production, each secret must be at least 32 characters. Generate secrets with openssl rand -hex 32.

Endpoints:

- Health: http://localhost:3000/health
- MCP Streamable HTTP: http://localhost:3000/mcp

The MCP endpoint is stateless and accepts authenticated JSON-RPC POST requests. The server returns JSON responses. Health checks do not expose secrets or stored conversation data.

## Docker deployment

See docs/DEPLOYMENT.md for persistent volumes, environment variables, reverse-proxy guidance, and health checks.

## Authentication and provider connection status

The current remote endpoint uses three separate bearer credentials. This is a real authentication mechanism for MCP clients that support a configured bearer token or custom Authorization header. It is **not OAuth 2.1**.

Some hosted MCP clients require OAuth 2.1 authorization and will not accept manually configured static bearer credentials. Do not assume that entering the endpoint URL alone completes a provider connection. OAuth 2.1 authorization-server metadata, dynamic client registration, user consent, account-level tenancy, and token revocation remain a separate implementation milestone.

Provider-owned cloud storage is not implemented. ContextLink stores records in its own configured database. A platform's data is never copied to another platform's workspace.

## Production limitations

Before offering this as a public multi-user service, implement and verify OAuth 2.1 authorization for each target client; per-user accounts and tenant isolation inside each platform workspace; managed database storage, encryption, backups, retention, export, and deletion; token rotation/revocation, audit logs, abuse monitoring, and operational alerting; and provider-by-provider connection testing.

The included SQLite storage is suitable for local development and a single persistent server instance. Do not run multiple replicas against a local SQLite file.

## Development checks

```bash
npm run typecheck
npm test
npm run build
```

## License

MIT — see LICENSE.