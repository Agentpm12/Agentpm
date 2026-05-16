# Hermes Agent + Skillpack

Hermes already loads skills from `~/.hermes/skills/`. Skillpack drops
manifests in `~/.skillpack/skills/`. There are three integration paths,
ordered by how invasive they are.

## Path 1: symlink (zero code)

The dead-simple option. Tell Hermes to read Skillpack's skill directory:

```bash
ln -s ~/.skillpack/skills/<author>/<skill> ~/.hermes/skills/<skill>
```

Hermes reads `.skill` manifests; Skillpack writes `skill.json` files
which are a superset of the same schema. If your Hermes version is
strict about the file extension, symlink with a rename:

```bash
ln -s ~/.skillpack/skills/<author>/<skill>/<version>/skill.json \
      ~/.hermes/skills/<skill>.skill
```

## Path 2: CLI shim

Add a Hermes shell function that proxies to `skillpack install`:

```bash
# ~/.hermes/aliases.sh
hermes_install_remote() {
  skillpack install "$1" \
    && ln -sfn ~/.skillpack/skills/"$1" ~/.hermes/skills/"$(basename "$1")"
}
alias hermes-install=hermes_install_remote
```

Now `hermes-install handle/skill-name` fetches, verifies, and registers
the skill in one step.

## Path 3: in-loop MCP

If your Hermes agent supports MCP tool servers (most builds do), point
it at the Skillpack MCP binary:

```yaml
# hermes.config.yaml
mcp_servers:
  skillpack:
    command: node
    args: ["/path/to/skillpack/packages/server/dist/mcp.js"]
    env:
      SKILLPACK_DATA_DIR: /path/to/skillpack/data
```

The agent now has `search_skills`, `get_skill`, and `install_skill` in
its toolbelt. It can decide mid-task that it needs a new skill, search
for one, and install it — without leaving the loop.

## Verifying signatures inside Hermes

Skillpack manifests carry an `ed25519:` signature. If you want Hermes
to refuse to load unsigned or tampered skills:

```ts
import { verifyManifest } from "@skillpack/shared";

const manifest = JSON.parse(fs.readFileSync(skillPath, "utf8"));
if (!(await verifyManifest(manifest))) {
  throw new Error(`refused to load ${skillPath}: signature invalid`);
}
```

That's the same code path `skillpack install` runs on download.
