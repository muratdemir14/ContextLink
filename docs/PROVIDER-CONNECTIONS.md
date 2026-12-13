# Provider connection checklist

ContextLink exposes one Streamable HTTP MCP endpoint at `/mcp`. Each provider must be configured as a separate client identity.

## ChatGPT

- Register the hosted MCP endpoint through the supported ChatGPT app/connector configuration.
- Implement and validate the authorization flow required by the target ChatGPT environment before production use.
- Verify tool discovery and each tool call in a test workspace.

## Claude

- Add the hosted MCP server as a remote connector using the supported Claude MCP connection flow.
- Complete the required authentication setup.
- Verify that the Claude credential maps only to the `claude` namespace.

## Gemini

- Add the hosted MCP endpoint through the supported Gemini MCP connection flow available to the target account.
- Complete the required authentication setup.
- Verify that the Gemini credential maps only to the `gemini` namespace.

## Current limitation

The repository currently uses static bearer tokens for local testing. Hosted provider connections may require OAuth 2.1 and provider-specific registration metadata. Do not assume that a static token can be pasted into every provider or that connecting MCP grants access to provider-owned cloud files.
