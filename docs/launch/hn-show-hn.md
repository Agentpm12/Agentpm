# Show HN draft

Pick **one** title from the list below and paste the body verbatim.
The HN formatting rules: plain text, no markdown headers, two newlines
between paragraphs.

---

## Title options (rank in order of preference)

1. `Show HN: Skillpack – npm for AI agent skills, self-hostable, no API keys`
2. `Show HN: Skillpack – a framework-agnostic registry for AI agent skills`
3. `Show HN: A signed, self-hostable registry for AI agent skills`

Keep it under 80 chars. Lowercase after the dash. Avoid emoji.

---

## Body

I built Skillpack because every agent framework I touched (Hermes, OpenClaw, a few internal ones) was reinventing the same skills — "deploy to staging", "summarize this thread", "run the tests". There's no shared place to publish a skill and have it work across frameworks.

Skillpack is a registry for skills. A skill is a JSON manifest: name, description, trigger patterns, parameters, steps, required tools. You sign it with an Ed25519 keypair you generate locally, publish it, and anyone running the registry can install + verify it. No accounts, no email, no API keys — just keys.

Things I'm proud of:

- Signatures are end-to-end. The CLI re-verifies on install; the registry can refuse to serve but can't forge.
- Search is hybrid: SQLite FTS5 for keywords, plus a local 384-dim embedding model (Xenova/all-MiniLM-L6-v2, runs on-device, no API key) for semantic recall. Final score is 0.4·keyword + 0.6·cosine.
- There's an MCP server bundled in, so agents can search and install skills mid-task from inside their own loop — works with Claude Desktop and (with a shim) Hermes / OpenClaw.
- The whole stack runs locally: one Node process, one SQLite file. `docker compose up` boots it.

What it's not (yet): there's no federation, no sandboxed skill test runner, no skill verification badges. Those are on the roadmap but I wanted to ship the part that's useful in isolation first.

The 25 seed skills cover deploys, lint+format, dependency audit, github/linear/slack integrations, screenshotting, PDF extraction, calendar slot finding, CSV profiling, etc. They're meant as a starting point — the actual value shows up when people publish their own.

MIT. Repo + quickstart: <https://github.com/Agentpm12/Agentpm>

Live registry: <https://skillpack.dev>  (or self-host in 60 seconds)

Happy to answer questions about the trust model, the search blend, or why I chose SQLite over a vector DB.

---

## Notes for posting

- Post **Tuesday or Wednesday, 9-11am Eastern**. Avoid Mondays (overflowing front page) and Fridays (low traffic).
- Don't post and run. Be in the comment thread for 4+ hours. The first 30 minutes of comments determine ranking.
- If asked "why not a Postgres + vector extension setup": short answer — SQLite + Float32 BLOBs is faster for under ~50k skills and removes the "set up your DB" step entirely. We swap the connection layer for production hosts that want Postgres.
- Don't ask for upvotes anywhere. HN aggressively penalizes vote rings.
