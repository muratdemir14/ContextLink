# Security notes

## Current prototype

- Three separate development credentials are configured through environment variables.
- Credentials are never accepted as tool arguments.
- The platform namespace is resolved by server-side authentication middleware.
- Database queries are scoped to the authenticated platform.
- Secrets and SQLite database files are excluded from Git.

## Not production-ready

The current static bearer-token mechanism is for controlled development only. Before public deployment:

1. Implement the OAuth 2.1 authorization flow required by the target MCP clients.
2. Bind every OAuth subject to a user account and a provider namespace.
3. Add token expiry, rotation, revocation, and secure secret storage.
4. Use encrypted managed storage and encrypted backups.
5. Add request size limits, rate limits, audit events, and abuse monitoring.
6. Define deletion, export, retention, and account-disconnection behavior.
7. Review provider-specific MCP connection and authorization requirements.

Never commit access tokens, private conversation exports, production database files, or user credentials.
