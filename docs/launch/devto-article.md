---
title: "Skillpack — npm for AI agent skills, with a trust model"
published: false
description: A signed, framework-agnostic registry for AI agent skills. No API keys, no accounts, self-hostable in 60 seconds.
tags: ai, opensource, typescript, devops
canonical_url: https://skillpack.dev/blog/launch
cover_image: ""
---

# Skillpack — npm for AI agent skills, with a trust model

Every AI agent framework I've used (Hermes, OpenClaw, a few internal
ones) ends up with a `skills/` directory full of small JSON or YAML
files describing tasks the agent can run: *deploy to staging*,
*summarize this thread*, *run the tests*. The format differs across
frameworks. The same skills get rewritten everywhere. There's no
shared place to publish one.

Skillpack is that shared place. Open source, MIT, self-hostable.

```bash
docker compose up                          # runs the registry
skillpack init                             # generates an ed25519 identity
skillpack publish ./skill.json             # signs + uploads
skillpack search "deploy to staging"       # hybrid keyword + semantic
skillpack install <handle>/deploy-to-staging  # verifies signature on install
```

## What's in a skill

A skill is a JSON manifest. The minimum:

```json
{
  "name": "deploy-to-staging",
  "version": "1.0.0",
  "description": "Builds the current branch and pushes it to staging.",
  "trigger_patterns": ["deploy to staging", "push to staging"],
  "frameworks": ["hermes", "openclaw", "generic"],
  "tools_required": ["shell", "docker"],
  "steps": [
    { "tool": "shell", "action": "git push origin HEAD:staging" }
  ]
}
```

The CLI adds two more fields at publish time: `author_pubkey` (your
Ed25519 public key) and `signature` (over the canonicalized manifest).
The registry verifies the signature before accepting. The CLI
re-verifies on install. The registry can refuse to serve a skill but
can't forge one.

## Why I chose the design I did

### Ed25519, not OAuth

Identity is a keypair on your laptop, not an account on a server.
The first key to publish `<handle>/<name>` owns the namespace; future
versions must be signed by the same key. There's no email, no
password, no GitHub OAuth — and no central party who can ban your
identity.

The handle is the first 12 hex characters of your public key. It's
ugly but stable across machines, registries, and time.

### SQLite for everything

Metadata, full-text index (FTS5), and embeddings all live in the same
file. Reasons:

1. **One transaction.** No race between writing metadata and indexing.
2. **One backup.** `cp skillpack.db` ships the whole state.
3. **No external services.** Self-hosters don't need Postgres + Redis +
   Elasticsearch to try the thing.

Embeddings are stored as raw Float32 little-endian blobs. Cosine
similarity is a tight loop over 384 floats; faster than escaping to a
vector extension for collections under ~50k skills.

### Local embeddings, no API keys

Semantic search uses `@xenova/transformers` with `all-MiniLM-L6-v2`. It
runs on the server — about 25 MB to download, ~250 MB resident, fast
enough on a single shared CPU. Final search score is
`0.4 * keyword_rank + 0.6 * semantic_score`.

This means "ship the branch" finds a skill named `deploy-to-staging`
even though there's no word overlap. And it means I don't have to ask
self-hosters to plug in an OpenAI key.

### Bundled MCP server

The thing I'm proudest of: agents can search and install skills from
inside their own loop. The bundled MCP server exposes three tools —
`search_skills`, `get_skill`, `install_skill` — and you can wire it
into Claude Desktop in three lines of config:

```json
{
  "mcpServers": {
    "skillpack": {
      "command": "node",
      "args": ["/path/to/skillpack/packages/server/dist/mcp.js"],
      "env": { "SKILLPACK_DATA_DIR": "/path/to/skillpack/data" }
    }
  }
}
```

After that, you can ask Claude *"find a skill that deploys to staging
and install it"* and it'll do exactly that — including the signature
verification.

## What I deliberately didn't do

- **No token.** No on-chain anything. Tokens turn registries into
  speculative assets and chase away the developer audience.
- **No social feed.** Moltbook already exists.
- **No mobile app.** Nobody publishes packages from their phone.
- **No AI skill generation.** Let users do that themselves; don't
  compete with your own contributors.

## What's next

Phases 1, 2, and 3 of the roadmap shipped today: registry, semantic
search, MCP, web UI. The next phases:

- **Framework integration plugins.** Hermes / OpenClaw / OpenHuman
  adapters that make `skillpack install` register the skill with the
  framework automatically.
- **Curation.** Signed / tested / deprecated / malicious-flagged
  badges. Optional sandboxed test runner.
- **Federation.** Multiple registries that mirror each other and
  resolve conflicts via signatures. Private registries that federate
  selectively with public ones.

If you ship an agent framework — or maintain skills for one — I'd love
to talk about an integration. The bar is low: a 50-line script that
reads from `~/.skillpack/skills/` and registers each manifest in your
framework's preferred format.

Repo: <https://github.com/Agentpm12/Agentpm>

Public registry: <https://skillpack.dev>

MIT.
