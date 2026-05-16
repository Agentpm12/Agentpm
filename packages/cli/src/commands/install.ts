import fs from "node:fs";
import path from "node:path";
import kleur from "kleur";
import { verifyManifest } from "@skillpack/shared";
import { ApiClient } from "../api.js";
import { ensureHome, loadConfig, SKILLS_DIR } from "../paths.js";

export async function cmdInstall(argv: string[]): Promise<void> {
  if (argv.length === 0) {
    throw new Error("usage: skillpack install <author/name>[@version]");
  }
  const spec = argv[0];
  const match = /^([a-z0-9_-]+)\/([a-z0-9_-]+)(?:@(.+))?$/i.exec(spec);
  if (!match) throw new Error(`invalid spec: ${spec}. Expected author/name[@version].`);
  const [, author, name, version] = match;

  const client = new ApiClient(loadConfig().registry);
  let targetVersion = version;
  if (!targetVersion) {
    const info = await client.info(author, name);
    targetVersion = info.latest;
  }
  const manifest = await client.manifest(author, name, targetVersion);
  const ok = await verifyManifest(manifest);
  if (!ok) {
    throw new Error(
      `signature verification FAILED for ${author}/${name}@${targetVersion}. ` +
        "Refusing to install. The manifest may have been tampered with in transit or at rest.",
    );
  }
  if (manifest.version !== targetVersion) {
    throw new Error(`server returned wrong version: requested ${targetVersion}, got ${manifest.version}`);
  }

  ensureHome();
  const dest = path.join(SKILLS_DIR, author, name, targetVersion);
  fs.mkdirSync(dest, { recursive: true });
  fs.writeFileSync(path.join(dest, "skill.json"), JSON.stringify(manifest, null, 2));
  const latestLink = path.join(SKILLS_DIR, author, name, "latest.json");
  fs.writeFileSync(latestLink, JSON.stringify({ version: targetVersion, installed_at: Date.now() }, null, 2));
  if (manifest.readme) {
    fs.writeFileSync(path.join(dest, "README.md"), manifest.readme);
  }

  process.stdout.write(
    [
      kleur.green(`Installed ${author}/${name}@${targetVersion}`),
      `  location: ${dest}`,
      `  signature: ${kleur.green("verified")}`,
      `  frameworks: ${manifest.frameworks.join(", ")}`,
      "",
    ].join("\n"),
  );
}
