import kleur from "kleur";
import { initKeys, loadKeys, keysLocationHint } from "../keys.js";

export async function cmdInit(argv: string[]): Promise<void> {
  const force = argv.includes("--force");
  const existing = loadKeys();
  if (existing && !force) {
    process.stdout.write(
      [
        kleur.yellow("A keypair already exists."),
        `  location:   ${keysLocationHint()}`,
        `  public key: ${existing.default.publicKey}`,
        "",
        "Pass --force to overwrite (this destroys the old identity).",
        "",
      ].join("\n"),
    );
    return;
  }
  const store = await initKeys({ force });
  process.stdout.write(
    [
      kleur.green("Generated new ed25519 identity."),
      `  location:   ${keysLocationHint()}`,
      `  public key: ${kleur.cyan(store.default.publicKey)}`,
      "",
      kleur.yellow("Keep the private key secret. It is the only thing proving you own your skills."),
      "",
    ].join("\n"),
  );
}
