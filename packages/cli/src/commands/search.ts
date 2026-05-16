import kleur from "kleur";
import { ApiClient } from "../api.js";
import { loadConfig } from "../paths.js";

export async function cmdSearch(argv: string[]): Promise<void> {
  const queryParts: string[] = [];
  let framework: string | undefined;
  let limit = 10;
  let semantic = true;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--framework" || a === "-f") framework = argv[++i];
    else if (a === "--limit" || a === "-n") limit = Number(argv[++i]);
    else if (a === "--no-semantic") semantic = false;
    else queryParts.push(a);
  }
  const query = queryParts.join(" ");
  if (!query) throw new Error("usage: skillpack search <query> [--framework f] [--limit n] [--no-semantic]");

  const client = new ApiClient(loadConfig().registry);
  const hits = await client.search(query, { framework, limit, semantic });
  if (hits.length === 0) {
    process.stdout.write(kleur.dim("No matches.\n"));
    return;
  }
  for (const h of hits) {
    process.stdout.write(
      `${kleur.cyan(`${h.author}/${h.name}`)}${kleur.dim("@" + h.version)}  ${kleur.dim("[" + h.frameworks.join(",") + "]")}\n`,
    );
    process.stdout.write(`  ${h.description}\n`);
    if (h.trigger_patterns.length) {
      process.stdout.write(kleur.dim(`  triggers: ${h.trigger_patterns.slice(0, 3).join(" | ")}\n`));
    }
  }
}
