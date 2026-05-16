# Contributing

Thanks for your interest in Skillpack.

## Local dev

```bash
pnpm install
pnpm --filter @skillpack/shared build
pnpm dev:server    # http://127.0.0.1:3030
pnpm dev:web       # http://127.0.0.1:5173 (proxies /v1 → :3030)
pnpm seed          # publish the 5 example skills
```

The `shared` package compiles to `dist/` and the other packages consume
that compiled output via the workspace import. Rebuild shared whenever
you touch it: `pnpm --filter @skillpack/shared build`.

## Tests

Each package's `pnpm test` runs the suite that lives next to it. The
canonical-JSON and sign/verify path has direct coverage in
`packages/shared/test/signing.test.ts`; please extend those tests when
touching the manifest schema or signing layer — that's the trust root.

```bash
pnpm --filter @skillpack/shared test
```

## Layout

```
packages/
  shared/   # Zod schema, ed25519, canonical JSON, semver compare
  server/   # Fastify REST + SQLite + MCP
  cli/      # skillpack command-line client
  web/      # React UI (Vite + Tailwind)
scripts/    # seed and ops scripts
seeds/      # example skill manifests
```

## Coding conventions

- **Strict TS** everywhere. No `any` without a comment explaining why.
- **No silent errors.** Throw with a useful message; the CLI surfaces
  `.message` to the user.
- **Don't add a comment to explain *what* the code does.** Add one only
  when the *why* would otherwise be lost (e.g. canonical JSON, trust
  invariants).
- Keep the shared package free of Node-only deps so it can run in the
  browser unchanged.

## Adding a new endpoint

1. Define the request/response shape in `@skillpack/shared` if it should
   be reusable across CLI / web / server.
2. Add the route in `packages/server/src/server.ts`. Use the Zod schema
   for validation; rely on the central error handler for HTTP status
   mapping (`AuthError → 401`, `ConflictError → 409`, validation → 400).
3. Add a client method in `packages/cli/src/api.ts` and
   `packages/web/src/api.ts`.

## Adding a new framework

Frameworks are an enum in
[`packages/shared/src/manifest.ts`](packages/shared/src/manifest.ts).
Add the identifier there, update the UI dropdown in
[`packages/web/src/pages/Home.tsx`](packages/web/src/pages/Home.tsx),
and any seed manifests that target it. No server changes are required —
frameworks are just an indexed tag.

## Release process

We don't publish to npm yet. Versions are tracked in each package's
`package.json`. When we're ready, the order is shared → server → cli →
web, and each gets its own changelog entry.

## Reporting bugs / security issues

Open an issue. For anything that looks like a signing or verification
bypass, mark it `security` and we'll triage privately.
