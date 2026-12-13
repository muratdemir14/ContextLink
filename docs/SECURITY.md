# Security model

## Implemented

- Separate credentials for ChatGPT, Claude, and Gemini namespaces.
- Platform identity is derived from the bearer credential, never from a tool argument.
- Credential comparisons use fixed-length SHA-256 digests and constant-time comparison.
- Production startup rejects missing, short, or duplicate platform credentials.
- Summary reads, searches, updates, and deletes are scoped by platform in SQL.
- JSON request bodies are limited to 256 KiB.
- MCP requests are rate-limited per client IP.
- CORS can be restricted to an explicit origin allowlist.
- Health responses do not reveal credentials or stored user content.
- SQLite database files and environment secrets are excluded from Git.

## Important boundaries

The current bearer-token adapter authenticates a platform workspace, not an individual end user. A single platform token shared by multiple people does not provide per-user privacy between those people. Do not issue one shared credential to unrelated users.

The current implementation is not an OAuth 2.1 authorization server. Hosted MCP clients that require OAuth cannot be considered integrated until OAuth discovery, authorization, consent, callback handling, token issuance, refresh, and revocation have been implemented and tested against that client.

The SQLite database is not encrypted by this application. Use encrypted persistent disks and backups, restrict host access, and do not store highly sensitive information until an appropriate encryption and retention design is deployed.

## Required before public multi-user launch

1. Implement MCP OAuth 2.1 and bind every authorized subject to an internal user ID and provider namespace.
2. Use a composite tenant scope such as (provider, provider_subject) on every record.
3. Add token expiry, refresh, rotation, revocation, and secure secret storage.
4. Move to managed durable storage with encryption and tested backups.
5. Add per-user quotas, rate limits, audit events, deletion/export, and retention controls.
6. Run security review and provider-specific connection tests.
7. Publish a privacy policy and clear data deletion procedure.

Never commit access tokens, private conversation exports, production database files, or user credentials.