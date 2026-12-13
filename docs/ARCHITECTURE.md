# Architecture

## Request flow

```text
ChatGPT / Claude / Gemini
          |
          | MCP Streamable HTTP + platform credential
          v
     ContextLink API
          |
          v
  Authentication middleware
          |
          | resolves credential -> platform namespace
          v
      MCP tool server
          |
          v
   Summary service / SQLite
```

## Platform isolation

The authentication layer maps a configured credential to exactly one platform identity. The identity is passed into tool registration as server-side context. Tool arguments do not accept a platform selector, and every database read/update filters by the authenticated platform.

This is platform-level isolation for the initial prototype. A multi-user public service must additionally map OAuth subjects to individual accounts and use a composite tenant key such as `(provider, provider_subject)`.

## Conversation capture

The model can only summarize messages that are available to it in the active conversation. ContextLink cannot inspect hidden provider history. The model sends the summary and structured context as arguments to `create_summary`.

## Conversation restore

`continue_conversation` returns a saved record to the active model. The model then uses that result as context in its current conversation. It does not reopen or mutate the source conversation.

## Storage evolution

The current SQLite adapter is suitable for local development and a single-instance prototype. A hosted service should replace it with a managed database, encrypted backups, retention controls, and per-user tenancy. Provider-owned cloud file storage is a separate integration and is not implemented by this server.
