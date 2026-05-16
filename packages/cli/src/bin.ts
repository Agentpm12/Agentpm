#!/usr/bin/env node
import kleur from "kleur";
import { cmdInit } from "./commands/init.js";
import { cmdPublish } from "./commands/publish.js";
import { cmdSearch } from "./commands/search.js";
import { cmdInstall } from "./commands/install.js";
import { cmdInfo } from "./commands/info.js";

const HELP = `
${kleur.bold("skillpack")} — package manager for AI agent skills

Usage:
  skillpack init                       Generate an ed25519 identity
  skillpack publish [./skill.json]     Sign and publish a skill manifest
  skillpack search <query> [flags]     Search the registry
  skillpack install <a/n>[@version]    Download + verify a skill
  skillpack info <a/n>[@version]       Inspect a skill

Search flags:
  --framework, -f   filter by framework (hermes|openclaw|openhuman|generic)
  --limit, -n       max results (default 10)
  --no-semantic     keyword-only search

Environment:
  SKILLPACK_REGISTRY  registry URL (default http://127.0.0.1:3030)
  SKILLPACK_HOME      identity + install root (default ~/.skillpack)
`;

async function main(): Promise<void> {
  const [, , cmd, ...rest] = process.argv;
  switch (cmd) {
    case "init":
      return cmdInit(rest);
    case "publish":
      return cmdPublish(rest);
    case "search":
      return cmdSearch(rest);
    case "install":
      return cmdInstall(rest);
    case "info":
      return cmdInfo(rest);
    case "help":
    case "--help":
    case "-h":
    case undefined:
      process.stdout.write(HELP);
      return;
    default:
      process.stderr.write(`Unknown command: ${cmd}\n${HELP}`);
      process.exit(2);
  }
}

main().catch((err) => {
  process.stderr.write(kleur.red(`error: ${(err as Error).message}\n`));
  if (process.env.SKILLPACK_DEBUG) process.stderr.write(`${(err as Error).stack}\n`);
  process.exit(1);
});
