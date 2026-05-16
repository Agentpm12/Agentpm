# Architecture

## Goals

1. **Trustless distribution.** Skills are signed by their author's key.
   Anyone can re-verify without trusting the registry operator.
2. **Zero-config local hosting.** SQLite on disk. No daemon, no separate
   search service, no embedding API.
3. **Framework-agnostic.** Manifests describe intent and steps in a way
   that any agent runtime can interpret. Frameworks are declared as tags,
   not hardcoded into the schema.
4. **Reproducible.** Canonical-JSON signatures mean the same logical
   manifest hashes identically regardless of serializer or whitespace.

## Components

```
                ┌─────────────────────────────────────────────────────┐
                │                       web (Vite)                    │
                │   search · skill detail · publish guide · keys      │
                └──────────────────────┬──────────────────────────────┘
                                       │ /v1/* (proxied in dev)
                                       ▼
        ┌──────────────┐         ┌─────────────────────────────────────┐
        │ skillpack CLI │ ──REST─▶│             server (Fastify)        │
        │ (init,       │         │  ┌────────────────────────────────┐ │
        │  publish,    │         │  │  Registry (publish/search)     │ │
        │  search,     │         │  ├────────────────────────────────┤ │
        │  install,    │         │  │  EmbeddingService  (xenova)    │ │
        │  info)       │         │  ├────────────────────────────────┤ │
        └──────────────┘         │  │  SkillStorage  (skill.json +   │ │
                                 │  │   tar.gz tarball)              │ │
        ┌──────────────┐  stdio  │  ├────────────────────────────────┤ │
        │  MCP client  │ ──MCP──▶│  │  MCP server (search/get tools) │ │
        │  (your agent)│         │  ├────────────────────────────────┤ │
        └──────────────┘         │  │  SQLite (better-sqlite3)       │ │
                                 │  │   skill_versions               │ │
                                 │  │   skill_fts        (FTS5)      │ │
                                 │  │   skill_embeddings (BLOB f32)  │ │
                                 │  │   authors                      │ │
                                 │  └────────────────────────────────┘ │
                                 │                                     │
                                 │       data/skills/<author>/<name>/  │
                                 │                  <version>/         │
                                 │                    skill.json       │
                                 │                    skill.tgz        │
                                 └─────────────────────────────────────┘
```

## Data flow: publish

1. CLI loads the local keypair from `~/.skillpack/keys.json`.
2. CLI parses the manifest with the Zod schema in `@skillpack/shared`.
3. CLI canonicalizes the manifest (sorted keys, no whitespace) and signs
   the bytes with Ed25519 (`@noble/ed25519`). The signature goes into the
   `signature` field.
4. CLI `POST`s the signed manifest to `/v1/skills`.
5. Server re-canonicalizes the same fields and re-verifies the signature
   against `author_pubkey`. It rejects the request on mismatch.
6. Server enforces ownership: `<author-handle>/<name>` must be signed by
   the original publishing key for all subsequent versions. The handle is
   derived deterministically from the first 12 hex chars of the public
   key — no DNS, no name servers, no race conditions.
7. Server writes the manifest + tarball to `data/skills/...`, inserts a
   row into `skill_versions`, indexes the searchable text into FTS5, and
   embeds the description+triggers into a 384-dim vector that goes into
   `skill_embeddings`.

## Data flow: search

`/v1/skills/search` runs in two phases when `semantic=1`:

1. **Keyword recall** via FTS5 (porter+unicode61 tokenizer). The query is
   split into prefix tokens (`deploy* OR stag*`) so partial matches work.
   The result is a candidate set, not a final ranking.
2. **Reranking** via cosine similarity against the local embedding for
   the user's query. The final score is
   `0.4 * keyword_rank + 0.6 * semantic_score`.

When `semantic=0` or the embedding service is disabled, the keyword
ranking stands on its own.

We deduplicate to one row per `(author, name)` pair before scoring so a
skill with twenty versions doesn't crowd the results.

## Why SQLite for everything

The metadata, full-text index, and embeddings live in the same database
file. This means:

- No race between writing metadata and writing search state — they're in
  the same transaction.
- A backup is `cp skillpack.db skillpack.db.bak`.
- Production migration to Postgres swaps the connection layer; the
  schema is already vanilla SQL.

For embeddings we store raw Float32 little-endian bytes. Cosine
similarity is a tight loop over 384 floats and is faster than escaping
to a vector extension for collections of this size (~10k skills).

## Why ed25519 + canonical JSON

A signed manifest must round-trip across clients with different JSON
serializers. Canonical JSON (deterministic key sort, no whitespace,
strict number formatting) gives us reproducible bytes. Ed25519 is small,
fast, and audit-friendly — `@noble/ed25519` is pure-JS so the same code
runs in CLI, server, and browser.

## Why Hermes-compatible

The `.skill` format Hermes uses is the most fleshed-out community spec
for portable agent skills, and adopting it as a superset means existing
Hermes skills publish unchanged. The extra fields Skillpack adds
(`author_pubkey`, `signature`, `frameworks`, `tags`, `homepage`) sit
alongside the Hermes fields without colliding.

## Trust model

- The registry **can** refuse to serve content.
- The registry **cannot** forge a manifest under someone else's name —
  the signature is verified end-to-end by `skillpack install`.
- A signed manifest is self-authenticating. You can copy a tarball
  out-of-band and verify it offline.
- The CLI never trusts the server's claim of "latest version" without
  fetching and verifying the manifest itself.
