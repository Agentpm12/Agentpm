import os from "node:os";
import path from "node:path";
import fs from "node:fs";

export const HOME = process.env.SKILLHUB_HOME
  ? path.resolve(process.env.SKILLHUB_HOME)
  : path.join(os.homedir(), ".skillhub");

export const KEYS_PATH = path.join(HOME, "keys.json");
export const SKILLS_DIR = path.join(HOME, "skills");
export const CONFIG_PATH = path.join(HOME, "config.json");

export function ensureHome(): void {
  fs.mkdirSync(HOME, { recursive: true });
  fs.mkdirSync(SKILLS_DIR, { recursive: true });
}

export interface CliConfig {
  registry: string;
}

export function loadConfig(): CliConfig {
  if (!fs.existsSync(CONFIG_PATH)) {
    return { registry: process.env.SKILLHUB_REGISTRY ?? "http://127.0.0.1:3030" };
  }
  const c = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8")) as Partial<CliConfig>;
  return { registry: process.env.SKILLHUB_REGISTRY ?? c.registry ?? "http://127.0.0.1:3030" };
}

export function saveConfig(c: CliConfig): void {
  ensureHome();
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(c, null, 2));
}
