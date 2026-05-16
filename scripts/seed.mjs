#!/usr/bin/env node
/**
 * Seed the local registry with example skills.
 *
 * Generates a deterministic-ish demo identity (or reuses one stored at
 * data/seed-keys.json), signs each seed manifest, and POSTs it to the
 * registry. Idempotent: re-running skips versions already present.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateKeypair, signManifest, SkillManifestCoreSchema } from "../packages/shared/dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SEEDS_DIR = path.join(ROOT, "seeds");
const KEYS_PATH = path.join(ROOT, "data", "seed-keys.json");
const REGISTRY = process.env.SKILLPACK_REGISTRY ?? "http://127.0.0.1:3030";

async function loadOrCreateKeys() {
  if (fs.existsSync(KEYS_PATH)) {
    return JSON.parse(fs.readFileSync(KEYS_PATH, "utf8"));
  }
  const kp = await generateKeypair();
  fs.mkdirSync(path.dirname(KEYS_PATH), { recursive: true });
  fs.writeFileSync(KEYS_PATH, JSON.stringify(kp, null, 2));
  return kp;
}

async function waitForRegistry(maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await fetch(`${REGISTRY}/v1/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`registry not reachable at ${REGISTRY}. Start it with: pnpm dev:server`);
}

async function main() {
  await waitForRegistry();
  const kp = await loadOrCreateKeys();
  process.stdout.write(`Using seed identity: ${kp.publicKey}\n`);

  const files = fs.readdirSync(SEEDS_DIR).filter((f) => f.endsWith(".json"));
  let ok = 0;
  let skipped = 0;
  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(SEEDS_DIR, f), "utf8"));
    raw.author_pubkey = kp.publicKey;
    const core = SkillManifestCoreSchema.parse(raw);
    const signed = await signManifest(core, kp.privateKey);
    const res = await fetch(`${REGISTRY}/v1/skills`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(signed),
    });
    if (res.status === 201) {
      ok++;
      process.stdout.write(`  + ${core.name}@${core.version}\n`);
    } else if (res.status === 409) {
      skipped++;
      process.stdout.write(`  · ${core.name}@${core.version} (already published)\n`);
    } else {
      const body = await res.text();
      throw new Error(`failed to publish ${core.name}: HTTP ${res.status} ${body}`);
    }
  }
  process.stdout.write(`\nDone. Published: ${ok}, skipped: ${skipped}\n`);
}

main().catch((e) => {
  process.stderr.write(`seed failed: ${e.stack ?? e}\n`);
  process.exit(1);
});
