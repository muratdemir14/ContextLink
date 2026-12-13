# Cloudflare Workers + D1 deployment

This guide deploys ContextLink as a stateless Streamable HTTP MCP server on Cloudflare Workers, with persistent summary data in D1.

## 1. Create the D1 database

From the repository root, run:

```bash
npx wrangler login
npx wrangler d1 create contextlink-db
```

The repository's `wrangler.toml` is already configured with the D1 database ID supplied for `contextlink-db`. Confirm that this database exists in the same Cloudflare account used by `wrangler login`. Keep the binding name as `DB`.

## 2. Apply the schema

```bash
npx wrangler d1 migrations apply contextlink-db --remote
```

The migration creates the summaries table and the platform/update-time index.

## 3. Configure platform secrets

Generate three separate random secrets (each at least 32 characters). Do not reuse one secret across platforms.

Set them as Worker secrets:

```bash
npx wrangler secret put CHATGPT_MCP_TOKEN
npx wrangler secret put CLAUDE_MCP_TOKEN
npx wrangler secret put GEMINI_MCP_TOKEN
```

Paste the corresponding secret when Wrangler prompts. Never commit these values or place them in `wrangler.toml`.

## 4. Deploy

Set the three independent platform credentials as Worker secrets. Generate random values of at least 32 characters and do not reuse them:

```bash
npx wrangler secret put CHATGPT_MCP_TOKEN
npx wrangler secret put CLAUDE_MCP_TOKEN
npx wrangler secret put GEMINI_MCP_TOKEN
```

Wrangler secrets are configured with the CLI; they are not stored in `wrangler.toml`.

```bash
npm install
npm run typecheck
npm run build:worker
npx wrangler deploy
```

The MCP endpoint will be:

`https://contextlink-mcp.<your-workers-subdomain>.workers.dev/mcp`

The health endpoint will be:

`https://contextlink-mcp.<your-workers-subdomain>.workers.dev/health`

## 5. Verify

- Open the health URL and confirm it reports `status: ok` and `storage: ready`.
- Send an MCP initialize request with a valid platform bearer token.
- Confirm a request without a token receives HTTP 401.
- Save a summary using one platform credential.
- Confirm the other two credentials cannot list or read that record.
- Deploy a new Worker version and confirm the record still exists in D1.

Use the MCP Inspector or a compatible MCP client to test tool discovery and calls. Opening `/mcp` in a normal browser tab is not an MCP protocol test.

## Current integration boundary

This deployment uses static bearer tokens. It can connect only to MCP clients that let you configure the matching bearer credential. Some hosted AI integrations require OAuth 2.1 and will reject static bearer authentication. Before calling ChatGPT, Claude, or Gemini integration complete, implement and test an OAuth authorization server and the provider's exact connection flow.

The token currently represents a provider workspace, not a unique end-user identity. Do not share one provider token among unrelated users in a public service.

## Free-tier note

Cloudflare D1 has a Free plan, but it has daily read/write limits and storage limits. If daily limits are exceeded, queries can fail until the limit resets. Check current usage and pricing before opening the service to other users.
