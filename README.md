# ContextLink

**One context workflow. Three isolated AI platforms.**

ContextLink is a remote Model Context Protocol server for saving, searching, updating, deleting, and restoring conversation summaries across separate ChatGPT, Claude, and Gemini workspaces.

## Runtime architecture

The Cloudflare deployment uses:

- **Cloudflare Workers** for the stateless Streamable HTTP MCP endpoint.
- **Cloudflare D1** for persistent SQLite-compatible storage.
- **Separate platform credentials** so each provider can access only its own workspace.
- **Wrangler** for local development, migrations, and deployment.

The original Node.js + Express + SQLite runtime remains available as a local/self-hosted adapter. The Cloudflare implementation is available on the `feature/cloudflare-workers-d1` branch. Its CI workflow currently passes, including typecheck, tests, Node build, Worker dry-run build, smoke test, and Docker build. It has not yet been deployed to your Cloudflare account.

## MCP tools

| Tool | Purpose |
|---|---|
| `create_summary` | Save a summary and structured context |
| `list_summaries` | List records in the authenticated platform workspace |
| `search_summaries` | Search titles and summary text |
| `read_summary` | Read one record by UUID |
| `update_summary` | Update a record |
| `delete_summary` | Permanently delete a record |
| `continue_conversation` | Return context by saved record ID |
| `continue_conversation_by_name` | Find and restore context by conversation title |
| `export_summary` | Return Markdown, TXT, or JSON export content |

MCP does not grant access to hidden chat history. The AI must supply content it can actually access. Restoring a summary gives a new chat background context; it does not reopen the original conversation or write into a provider's private cloud storage.

## Cloudflare setup

See [Cloudflare deployment guide](docs/CLOUDFLARE.md).

The Worker is configured for the D1 database `contextlink-db` using the database ID already supplied for this project. It requires a D1 binding named `DB` and three distinct Worker secrets:

- `CHATGPT_MCP_TOKEN`
- `CLAUDE_MCP_TOKEN`
- `GEMINI_MCP_TOKEN`

The credentials must be random, distinct, and at least 32 characters long. Store them as Worker secrets; never commit real values.

## Authentication status

The current Worker branch uses platform-specific static bearer credentials. This is **not OAuth 2.1**. Hosted MCP clients that require OAuth authorization will need the separate OAuth authorization-server integration before they can connect. Do not treat a deployed endpoint as proof of provider compatibility.

The bearer credentials identify a platform workspace, not an individual user account. A public multi-user launch requires OAuth, per-user tenant identity, account management, and verified provider-specific authorization.

## Data isolation

Every storage query includes the authenticated platform scope. A ChatGPT credential cannot list, read, update, or delete Claude or Gemini records. Platform identity is derived from server-side authentication, never from MCP tool arguments.

## Deploy to Cloudflare

The repository's `wrangler.toml` is configured with the supplied D1 database ID. Before deployment, apply the migration and add the three secrets in Cloudflare:

```bash
npx wrangler login
npx wrangler d1 migrations apply contextlink-db --remote
npx wrangler secret put CHATGPT_MCP_TOKEN
npx wrangler secret put CLAUDE_MCP_TOKEN
npx wrangler secret put GEMINI_MCP_TOKEN
npx wrangler deploy
```

Generate each token separately with `openssl rand -hex 32`. Never commit them. After deployment, verify `/health` reports `status: ok` and `storage: ready`. See [Cloudflare deployment guide](docs/CLOUDFLARE.md).

## Development checks

```bash
npm install
npm run typecheck
npm test
npm run build
npm run build:worker
```

## License

MIT — see [LICENSE](LICENSE).
