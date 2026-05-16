# OpenClaw + Skillpack

OpenClaw represents skills as Soul.md fragments — markdown files with
YAML front-matter that the agent loads as part of its prompt. Skillpack
manifests are JSON. The bridge is a small converter.

## Converting a Skillpack manifest to Soul.md

```ts
import { SignedSkillManifest } from "@skillpack/shared";

export function toSoulMd(m: SignedSkillManifest): string {
  const frontmatter = [
    "---",
    `name: ${m.name}`,
    `version: ${m.version}`,
    `triggers: ${JSON.stringify(m.trigger_patterns)}`,
    `tools: ${JSON.stringify(m.tools_required ?? [])}`,
    `signed_by: ${m.author_pubkey}`,
    "---",
  ].join("\n");

  const body = [
    `# ${m.name}`,
    "",
    m.description,
    "",
    "## Steps",
    ...m.steps.map((s, i) =>
      `${i + 1}. ${s.tool ? "`" + s.tool + "` — " : ""}${s.description ?? s.action ?? ""}`
    ),
  ].join("\n");

  return `${frontmatter}\n\n${body}\n`;
}
```

Drop the result into `~/.openclaw/souls/<skill>.md` and OpenClaw picks
it up on next reload.

## End-to-end install

A `openclaw-install` shell helper that wraps `skillpack install`:

```bash
#!/usr/bin/env bash
# ~/.local/bin/openclaw-install
set -euo pipefail
REF="$1"  # e.g. a3f9.../deploy-to-staging
skillpack install "$REF"
node /path/to/skillpack-soul-bridge.mjs "$REF" \
  > "$HOME/.openclaw/souls/$(basename "$REF").md"
echo "installed into $HOME/.openclaw/souls/"
```

Where `skillpack-soul-bridge.mjs` reads the installed `skill.json` and
emits Soul.md using the `toSoulMd` helper above.

## Signature checks at load time

OpenClaw doesn't natively understand `ed25519:` signatures. The
converter above embeds `signed_by` into the front-matter, so a soul can
read it back and refuse to act if the public key isn't on its allowlist.
Strict mode:

```yaml
# in your OpenClaw config
soul_allowlist:
  - ed25519:a3f9c4b2...
  - ed25519:b1d8e7f3...
```

Souls outside the allowlist get loaded but flagged as untrusted; the
agent's system prompt should treat them accordingly.

## Why this is a converter and not a native plugin

OpenClaw's skill format is more opinionated than Hermes's — it bakes
prose into the runtime. Rather than fork Skillpack's manifest format,
we convert at install time. The signature still travels with the
artifact (in the front-matter), so trust isn't broken.
