# Skillpack

An open-source, framework-agnostic skill registry for AI agents. Think
"npm for agent skills": developers publish reusable skill manifests, other
developers install them into Hermes Agent, OpenClaw, OpenHuman, or any
custom framework.

- **No accounts.** Identities are Ed25519 keypairs you generate locally.
- **No API keys.** Embeddings run on-device via `@xenova/transformers`.
- **Self-hostable.** Single Node process + SQLite. Zero external services.
- **Framework-agnostic.** A manifest is a JSON file; frameworks are tags.

## Quickstart

```bash
pnpm install
pnpm --filter @skillpack/shared build       # other packages depend on this
pnpm dev:server                             # http://127.0.0.1:3030
# in another terminal:
pnpm seed                                   # publish the 5 example skills
pnpm dev:web                                # http://127.0.0.1:5173
```

Or with Docker:

```bash
docker compose up
```

Try the CLI:

```bash
cd packages/cli && pnpm build && npm link
skillpack init
skillpack search "deploy"
skillpack install <handle>/deploy-to-staging
```

## What's in the box

| Package              | Purpose                                                  |
| -------------------- | -------------------------------------------------------- |
| `@skillpack/shared`  | Manifest schema (Zod), Ed25519 sign/verify, canonical JSON |
| `@skillpack/server`  | Fastify REST API + SQLite + MCP server                   |
| `@skillpack/cli`     | `skillpack` command-line client                          |
| `@skillpack/web`     | React + Vite + Tailwind UI                               |

## Manifest format

A skill is a JSON file. Minimum viable example:

```json
{
  "name": "deploy-to-staging",
  "version": "1.0.0",
  "description": "Builds the current branch and pushes it to staging.",
  "trigger_patterns": ["deploy to staging"],
  "frameworks": ["hermes", "openclaw", "generic"],
  "tools_required": ["shell", "docker"],
  "steps": [
    { "tool": "shell", "action": "git push origin HEAD:staging" }
  ]
}
```

`author_pubkey` and `signature` are added by the CLI at publish time. The
signature covers the canonicalized manifest (all fields except
`signature`) so it's reproducible across clients.

The manifest is compatible with Hermes `.skill` files as a superset.

## API

REST endpoints (see [`packages/server/src/server.ts`](packages/server/src/server.ts)):

- `POST /v1/skills` — publish (signature verified)
- `GET /v1/skills/search?q=...&framework=...` — hybrid keyword + semantic
- `GET /v1/skills/:author/:name` — list versions
- `GET /v1/skills/:author/:name/:version` — full manifest
- `GET /v1/skills/:author/:name/:version/download` — gzipped tarball (counts toward download stats)

There's also an MCP server (`packages/server/src/mcp.ts`) so agents can
call `search_skills`, `get_skill`, and `install_skill` from inside their
own loop. Integration guides:

- [Claude Desktop](docs/integrations/claude-desktop.md)
- [Hermes Agent](docs/integrations/hermes.md)
- [OpenClaw](docs/integrations/openclaw.md)

## Configuration

| Env var                       | Default                  | Purpose                       |
| ----------------------------- | ------------------------ | ----------------------------- |
| `PORT`                        | `3030`                   | Server port                   |
| `HOST`                        | `127.0.0.1`              | Bind address                  |
| `SKILLPACK_DATA_DIR`          | `./data`                 | DB + skill files root         |
| `SKILLPACK_DISABLE_EMBEDDINGS`| unset                    | Set to `1` to skip ML model   |
| `SKILLPACK_EMBED_MODEL`       | `Xenova/all-MiniLM-L6-v2`| HuggingFace model id          |
| `SKILLPACK_REGISTRY` (CLI)    | `http://127.0.0.1:3030`  | Registry URL the CLI talks to |
| `SKILLPACK_HOME` (CLI)        | `~/.skillpack`           | Local keys + install root     |

## Further reading

- [ARCHITECTURE.md](ARCHITECTURE.md) — system design and data flow
- [CONTRIBUTING.md](CONTRIBUTING.md) — local dev, conventions, releases

## License

MIT.
