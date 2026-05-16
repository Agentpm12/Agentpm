import kleur from "kleur";
import { ApiClient } from "../api.js";
import { loadConfig } from "../paths.js";
import { compareVersions } from "@skillpack/shared";

export async function cmdInfo(argv: string[]): Promise<void> {
  if (argv.length === 0) {
    throw new Error("usage: skillpack info <author/name>[@version]");
  }
  const match = /^([a-z0-9_-]+)\/([a-z0-9_-]+)(?:@(.+))?$/i.exec(argv[0]);
  if (!match) throw new Error(`invalid spec: ${argv[0]}`);
  const [, author, name, version] = match;

  const client = new ApiClient(loadConfig().registry);
  const info = await client.info(author, name);
  const targetVersion = version ?? info.latest;
  const manifest = await client.manifest(author, name, targetVersion);

  const versions = [...info.versions].sort((a, b) => compareVersions(a.version, b.version)).map((v) => v.version);

  process.stdout.write(
    [
      kleur.cyan(`${author}/${name}@${targetVersion}`),
      "",
      manifest.description,
      "",
      kleur.dim("frameworks:  ") + manifest.frameworks.join(", "),
      kleur.dim("tools:       ") + (manifest.tools_required ?? []).join(", "),
      kleur.dim("triggers:    ") + manifest.trigger_patterns.join(" | "),
      kleur.dim("license:     ") + (manifest.license ?? "MIT"),
      kleur.dim("author:      ") + manifest.author_pubkey,
      kleur.dim("versions:    ") + versions.join(", "),
      "",
    ].join("\n"),
  );
}
