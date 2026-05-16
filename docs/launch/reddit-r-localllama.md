# Reddit r/LocalLLaMA draft

The LocalLLaMA crowd cares deeply about local-first, no-API-keys, and
on-device models. Lead with those. Don't oversell the "agent" framing
— this subreddit is allergic to it.

---

## Title options

1. `Skillpack: a self-hostable registry for AI agent skills (local embeddings, no API keys)`
2. `Built an "npm for agent skills" that runs entirely on-device — local embeddings via MiniLM, no OpenAI key`
3. `Self-hostable signed skill registry for LLM agents — uses local embeddings (Xenova/transformers)`

Pick #2 or #3. The first is too generic.

---

## Body

I've been frustrated that every agent framework reimplements the same skills (deploy, summarize, run tests, fetch RSS, etc.) with slightly different bugs. So I built Skillpack: a registry where you publish a signed skill manifest once and any framework can install it.

The bits this subreddit will probably care about:

- **Local everything.** Embeddings run on-device via `@xenova/transformers` with `Xenova/all-MiniLM-L6-v2`. No OpenAI / Anthropic / Cohere keys anywhere. No telemetry.
- **Self-hostable in 60 seconds.** `docker compose up`. One Node process, one SQLite file. That's the whole stack.
- **Identity = ed25519 keypair on your machine.** No accounts, no email, no GitHub OAuth. The first key to publish `<handle>/<name>` owns it; subsequent versions must be signed by the same key.
- **Hybrid search.** SQLite FTS5 + cosine over 384-dim vectors stored as Float32 BLOBs. Final score blends keyword and semantic 0.4/0.6.
- **MCP server included.** So an agent can search and install skills inside its own loop, instead of you having to pre-load every skill at boot.

I'm running it locally with a 7B model via llama.cpp, calling out to it from skill steps tagged with `tool: llm`. No need for a hosted inference provider — the registry just describes the steps; your runtime decides how to execute them.

Repo (MIT): https://github.com/Agentpm12/Agentpm

Things I want feedback on:

1. The manifest format. It's a superset of the Hermes `.skill` format. If you ship skills for a different framework, would this work for you with a thin shim?
2. The local embedding model. `all-MiniLM-L6-v2` is 384-dim, 25 MB, fast enough on a single shared CPU. Would you swap it for `bge-small-en-v1.5` or `multilingual-e5-small`?
3. The trust model. Signatures everywhere, but no reputation system yet. Is that the right starting point, or should I land verification badges sooner?

Happy to answer questions about the search blend, the SQLite-only architecture, or anything else.

---

## Notes for posting

- Post **9am UTC Monday** or **8pm UTC Tuesday** for the European + US east-coast overlap.
- Cross-posting to r/MachineLearning is risky there — they mod heavily against "show off your project" posts. Skip.
- r/selfhosted is a softer cross-post — same body, change the title to lead with "Self-hostable agent skill registry".
- Don't post links in comments to your other accounts. Reddit punishes that pattern.
- Engage technical questions thoroughly. Vague replies ("good question, looking into it") get downvoted.
