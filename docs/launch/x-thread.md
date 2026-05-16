# X (Twitter) thread

7 tweets. Image attachments noted in brackets. Quote each carefully — X
truncates at 280 chars and the line breaks below are deliberate.

---

**1/ Hook**

shipped Skillpack — npm for AI agent skills

publish a signed manifest once, any framework (Hermes, OpenClaw, your own) installs it with one command

no accounts. no api keys. self-hostable.

MIT.

[attach: screenshot of the home search page with a few seeded skills]

---

**2/ The problem**

every agent framework reinvents "deploy to staging" "summarize this thread" "run the tests"

there's no shared registry. so the same skill gets rewritten in fifteen different repos with fifteen different bugs.

Skillpack is that registry.

---

**3/ How it works**

a skill is a JSON manifest:

  name + description
  trigger patterns
  parameters
  steps
  tools required

you sign it with an ed25519 keypair you generate locally. the registry verifies the signature. installs re-verify on the client. no MITM possible.

---

**4/ Search**

hybrid:
  • FTS5 keyword index in SQLite
  • local 384-dim embeddings (Xenova/all-MiniLM-L6-v2)
  • cosine similarity
  • final score: 0.4 keyword + 0.6 semantic

zero API keys. the model runs on the box. "ship the branch" finds `deploy-to-staging` even with no word overlap.

[attach: gif of typing "ship the branch" and the right skill ranking #1]

---

**5/ Agent-native**

bundled MCP server exposes search_skills, get_skill, install_skill.

your agent can decide mid-task that it needs a skill, search the registry, install it, and use it — without leaving its loop.

drop it into claude desktop in 3 lines of config.

---

**6/ Self-host**

one node process + one sqlite file.

  docker compose up

that's it. no postgres, no redis, no elasticsearch, no openai key.

cost to run a private registry for your team: $4/mo on hetzner.

---

**7/ Roadmap**

phase 1-3 shipped today: registry, signing, semantic search, MCP, web UI.

next: framework integration plugins (hermes, openclaw), curation badges (signed/tested/deprecated), federation.

token? no. never. that's how registries die.

repo → https://github.com/Agentpm12/Agentpm

---

## Posting notes

- Post **9-11am Eastern, Tuesday or Wednesday**. Skip Mondays.
- Don't tag people aggressively. Tag at most: @hermes-agent if they have an X account, and the OpenClaw team if they do.
- Reply to your own thread once an hour with related context (a screenshot, a real install command, a contributor highlight) — keeps it surfacing.
- The image in tweet 4 (gif of semantic search) is the carry. If you can only attach one, it's that one.
