# Good first issues

Concrete, well-scoped starter tasks. Pick one, drop a comment on the
matching GitHub issue (or open one referencing this doc), and ship.

Each entry lists the affected package, an estimated effort, and the
acceptance check that closes it.

## 1. `skillpack list` (CLI)

- **Package:** `@skillpack/cli`
- **Effort:** ~30 min
- **Why:** users want to see what's installed locally without
  remembering paths.
- **How:** read `~/.skillpack/skills/`, recurse, print
  `author/name@version` and the install time. Use `kleur` for color
  consistency.
- **Done when:** running `skillpack list` after at least one
  `skillpack install` prints the installed skills.

## 2. `skillpack uninstall <author/name>` (CLI)

- **Package:** `@skillpack/cli`
- **Effort:** ~45 min
- **Why:** there's no current way to clean up locally.
- **How:** mirror `cmdInstall`'s path logic. Prompt for confirmation
  unless `--force`.
- **Done when:** the directory is removed and `skillpack list` no longer
  shows it.

## 3. Manifest validation error explainer (CLI)

- **Package:** `@skillpack/cli`
- **Effort:** ~1 hr
- **Why:** Zod errors are verbose. Most failures are 2–3 common ones
  (missing field, bad version, malformed key).
- **How:** wrap `SkillManifestCoreSchema.parse` in `cmdPublish` and map
  the first issue to a one-line explanation with a fix hint.
- **Done when:** publishing a manifest with `version: "1.0"` (no patch)
  prints "version must be semver (e.g. 1.0.0)" not the raw zod tree.

## 4. README badges

- **Package:** repo root
- **Effort:** ~15 min
- **Why:** project legitimacy signals.
- **How:** add badges for CI status, license, latest release. Use
  `shields.io`.
- **Done when:** the README renders three badges below the title.

## 5. Dockerfile size diet

- **Package:** repo root
- **Effort:** ~1 hr
- **Why:** the runtime image is bigger than it needs to be; we copy too
  much from the builder.
- **How:** use `node:20-bookworm-slim` plus distroless for the final
  stage. Measure with `docker images`.
- **Done when:** image is <200 MB and `docker compose up` still works.

## 6. Embedding model selector

- **Package:** `@skillpack/server`
- **Effort:** ~45 min
- **Why:** all-MiniLM-L6-v2 is the default but some users want
  multilingual coverage.
- **How:** validate `SKILLPACK_EMBED_MODEL` against an allowlist of
  known-good HuggingFace IDs, log a clear warning if it's not on the
  list.
- **Done when:** booting with an unknown model name prints a warning
  but still attempts to load.

## 7. `skillpack info` shows download count

- **Package:** `@skillpack/cli`
- **Effort:** ~15 min
- **Why:** the server already returns it; the CLI ignores it.
- **How:** read `downloads.total` from the info response and print it.
- **Done when:** `skillpack info handle/name` prints
  `installs: 42`.

## 8. Skill detail page: framework filter chips link to home

- **Package:** `@skillpack/web`
- **Effort:** ~20 min
- **Why:** discovery — clicking "hermes" on a skill should show all
  hermes skills.
- **How:** wrap the framework pill in a `<Link>` to
  `/?framework=hermes`.
- **Done when:** clicking the chip navigates to the filtered list.

## 9. CLI: `--registry` flag

- **Package:** `@skillpack/cli`
- **Effort:** ~30 min
- **Why:** users with multiple registries (public + private) want to
  switch per-command without `SKILLPACK_REGISTRY=…`.
- **How:** parse `--registry` in each command's argv, override
  `loadConfig().registry`.
- **Done when:** `skillpack search foo --registry http://localhost:9000`
  hits the alternate registry.

## 10. Author profile page (web)

- **Package:** `@skillpack/web`
- **Effort:** ~2 hr
- **Why:** the roadmap lists author profiles; this is the static
  version of one.
- **How:** add `/u/:author` route, query the search API filtered by
  author handle, render a list of skills.
- **Done when:** clicking on `author/` in a skill card opens the author
  page.

## Picking one up

Open an issue titled "I'll take #N: <task name>" or comment on an
existing one. We assign on a first-come basis. If you stall, no shame —
unassign yourself and we'll pass it on.
