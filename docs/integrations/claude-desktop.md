# Plugging Skillpack into Claude Desktop

Claude Desktop speaks MCP. Once you wire Skillpack's MCP server in,
Claude can search the registry and install skills mid-conversation
without leaving its loop.

## 1. Build the server

```bash
pnpm install
pnpm --filter @skillpack/shared build
pnpm --filter @skillpack/server build
```

This produces `packages/server/dist/mcp.js`. The MCP server reads the
same SQLite DB as the REST server, so it can run alongside it.

## 2. Edit `claude_desktop_config.json`

Location:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- Linux: `~/.config/Claude/claude_desktop_config.json`

Add (or merge) the following:

```json
{
  "mcpServers": {
    "skillpack": {
      "command": "node",
      "args": ["/absolute/path/to/skillpack/packages/server/dist/mcp.js"],
      "env": {
        "SKILLPACK_DATA_DIR": "/absolute/path/to/skillpack/data"
      }
    }
  }
}
```

Use the absolute path — Claude Desktop launches the server outside your
project directory.

## 3. Restart Claude Desktop

You should see three new tools available in the chat: `search_skills`,
`get_skill`, `install_skill`.

## 4. Try it

> Search Skillpack for a skill that deploys to staging, then install the
> best match.

Claude will call `search_skills(query="deploy to staging")`, pick the
top result, and call `install_skill(author=..., name=...)`. The skill
ends up in `~/.skillpack/skills/<author>/<name>/<version>/skill.json`,
signature pre-verified.

## Troubleshooting

- **"tool not visible"** — check the Claude Desktop developer console:
  Help → Developer → "Toggle Developer Tools". MCP boot errors show up
  there.
- **"better-sqlite3 native binding"** — the server uses better-sqlite3.
  If Claude Desktop ships with a different Node ABI than the one you
  built against, rebuild with `pnpm rebuild better-sqlite3`.
- **"slow first response"** — the embedding model (~25 MB) downloads
  lazily on first semantic search. Set `SKILLPACK_DISABLE_EMBEDDINGS=1`
  to skip it (you'll fall back to keyword-only search).

## Pointing at a remote registry

The MCP server queries the local SQLite directly. If you want Claude
Desktop to query a *remote* registry instead, run a local MCP server
that proxies to the remote HTTP API — see
[`docs/integrations/hermes.md`](hermes.md) for the same pattern.
