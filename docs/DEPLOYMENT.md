# Deployment guide

## Requirements

- Node.js 22+ or Docker.
- A public HTTPS URL with a valid TLS certificate for hosted MCP clients.
- A persistent disk/volume mounted at the database directory.
- Three distinct random platform credentials.

## Environment

| Variable | Required | Description |
|---|---:|---|
| NODE_ENV | Yes | Set to production |
| PORT | Host-dependent | HTTP port, usually injected by host |
| HOST | No | Defaults to 0.0.0.0 |
| MCP_PATH | No | Defaults to /mcp |
| DATABASE_PATH | Yes | Path on the persistent volume |
| CHATGPT_MCP_TOKEN | Yes | Unique random secret, 32+ characters |
| CLAUDE_MCP_TOKEN | Yes | Different unique random secret |
| GEMINI_MCP_TOKEN | Yes | Different unique random secret |
| CORS_ORIGINS | Browser clients | Comma-separated exact origin allowlist |
| TRUST_PROXY | If behind trusted proxy | Enable only for one trusted proxy hop |

Generate each token separately with openssl rand -hex 32. Never place real values in GitHub files, screenshots, or chat logs.

## Docker Compose

1. Copy .env.example to .env.
2. Set production values and the three unique secrets.
3. Ensure the host directory/volume used by /app/data is persistent.
4. Start the service:

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f contextlink
```

The included Compose file stores SQLite data in a named Docker volume and checks /health.

## Reverse proxy

Terminate TLS at a trusted reverse proxy. Forward the original client IP only from that trusted proxy. Set TRUST_PROXY=true only when the deployment topology has exactly one trusted proxy hop; otherwise leave it false and configure Express trust proxy explicitly for the actual topology.

Do not expose the service over plain HTTP to the public internet. Do not expose the SQLite volume.

## Verify

- GET /health returns HTTP 200 and storage: ready.
- An unauthenticated POST /mcp returns HTTP 401.
- An authenticated MCP initialize request returns a valid MCP JSON-RPC response.
- Each platform credential sees only its own records.
- Restarting the container preserves saved records.

## Current integration caveat

This release uses static platform bearer credentials. It works only with MCP clients that support the required bearer credential configuration. OAuth-only hosted MCP clients require the separate OAuth 2.1 implementation; do not treat deployment as proof that ChatGPT, Claude, or Gemini has connected successfully.