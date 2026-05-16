import fs from "node:fs";
import path from "node:path";
import kleur from "kleur";
import { SkillManifestCoreSchema, signManifest } from "@skillpack/shared";
import { activeKeypair } from "../keys.js";
import { loadConfig } from "../paths.js";
import { ApiClient } from "../api.js";

export async function cmdPublish(argv: string[]): Promise<void> {
  const target = argv[0] ?? "skill.json";
  const file = path.resolve(target);
  if (!fs.existsSync(file)) {
    throw new Error(`manifest not found: ${file}`);
  }
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;

  const kp = await activeKeypair();
  if (!raw.author_pubkey) raw.author_pubkey = kp.publicKey;
  if (raw.author_pubkey !== kp.publicKey) {
    throw new Error(
      `manifest author_pubkey (${raw.author_pubkey}) does not match your active key (${kp.publicKey}). ` +
        "Rotate the manifest, or use a different identity.",
    );
  }

  if ("readme" in raw === false) {
    const readme = path.join(path.dirname(file), "README.md");
    if (fs.existsSync(readme)) {
      raw.readme = fs.readFileSync(readme, "utf8");
    }
  }

  const core = SkillManifestCoreSchema.parse(raw);
  const signed = await signManifest(core, kp.privateKey);

  const client = new ApiClient(loadConfig().registry);
  const result = await client.publish(signed);
  process.stdout.write(
    [
      kleur.green("Published."),
      `  ${kleur.cyan(`${result.author}/${result.name}@${result.version}`)}`,
      `  registry: ${loadConfig().registry}`,
      "",
    ].join("\n"),
  );
}
