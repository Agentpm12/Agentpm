#!/usr/bin/env node
/**
 * End-to-end smoke test: boot the server, publish a skill, search for it,
 * download it, verify the signature, exit. Used by CI.
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  generateKeypair,
  signManifest,
  verifyManifest,
  SkillManifestCoreSchema,
} from "../packages/shared/dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = 3131;
const REGISTRY = `http://127.0.0.1:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "skillpack-smoke-"));

function fail(msg) {
  process.stderr.write(`SMOKE FAILED: ${msg}\n`);
  process.exit(1);
}

async function waitForHealth(maxMs = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    try {
      const r = await fetch(`${REGISTRY}/v1/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  fail(`server did not come up at ${REGISTRY}`);
}

async function main() {
  process.stdout.write(`smoke: data dir = ${DATA}\n`);
  const child = spawn(process.execPath, [path.join(ROOT, "packages/server/dist/bin.js")], {
    env: {
      ...process.env,
      PORT: String(PORT),
      HOST: "127.0.0.1",
      SKILLPACK_DATA_DIR: DATA,
      SKILLPACK_DISABLE_EMBEDDINGS: "1",
      LOG_LEVEL: "warn",
    },
    stdio: ["ignore", "inherit", "inherit"],
  });
  const cleanup = () => {
    try { child.kill("SIGTERM"); } catch {}
    try { fs.rmSync(DATA, { recursive: true, force: true }); } catch {}
  };
  process.on("exit", cleanup);
  process.on("uncaughtException", (e) => { cleanup(); throw e; });

  await waitForHealth();
  process.stdout.write("smoke: server up\n");

  const kp = await generateKeypair();
  const core = SkillManifestCoreSchema.parse({
    name: "smoke-test",
    version: "1.0.0",
    author_pubkey: kp.publicKey,
    description: "End-to-end CI smoke test skill.",
    trigger_patterns: ["smoke test"],
    frameworks: ["generic"],
    steps: [{ description: "do the thing" }],
  });
  const signed = await signManifest(core, kp.privateKey);

  // publish
  let r = await fetch(`${REGISTRY}/v1/skills`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(signed),
  });
  if (r.status !== 201) fail(`publish: HTTP ${r.status} ${await r.text()}`);
  const pub = await r.json();
  process.stdout.write(`smoke: published ${pub.author}/${pub.name}@${pub.version}\n`);

  // search
  r = await fetch(`${REGISTRY}/v1/skills/search?q=smoke&semantic=0`);
  if (!r.ok) fail(`search: HTTP ${r.status}`);
  const { results } = await r.json();
  const hit = results.find((x) => x.name === "smoke-test");
  if (!hit) fail("search did not return the published skill");
  process.stdout.write("smoke: search ok\n");

  // get manifest
  r = await fetch(`${REGISTRY}/v1/skills/${pub.author}/${pub.name}/${pub.version}`);
  if (!r.ok) fail(`get: HTTP ${r.status}`);
  const fetched = await r.json();
  const ok = await verifyManifest(fetched);
  if (!ok) fail("signature did not verify after round-trip");
  process.stdout.write("smoke: signature verified\n");

  // download tarball
  r = await fetch(`${REGISTRY}/v1/skills/${pub.author}/${pub.name}/${pub.version}/download`);
  if (!r.ok) fail(`download: HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 64) fail(`tarball too small: ${buf.length} bytes`);
  process.stdout.write(`smoke: tarball ${buf.length} bytes\n`);

  // info should reflect 1 download
  r = await fetch(`${REGISTRY}/v1/skills/${pub.author}/${pub.name}`);
  if (!r.ok) fail(`info: HTTP ${r.status}`);
  const info = await r.json();
  if (!info.downloads || info.downloads.total !== 1) {
    fail(`download counter not bumped: ${JSON.stringify(info.downloads)}`);
  }
  process.stdout.write("smoke: download counter ok\n");

  // duplicate publish should 409
  r = await fetch(`${REGISTRY}/v1/skills`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(signed),
  });
  if (r.status !== 409) fail(`expected 409 on duplicate publish, got ${r.status}`);
  process.stdout.write("smoke: duplicate guarded ok\n");

  // tampered manifest should fail signature
  const tampered = { ...signed, description: "MITM" };
  r = await fetch(`${REGISTRY}/v1/skills`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(tampered),
  });
  if (r.status !== 401) fail(`expected 401 on tampered publish, got ${r.status}`);
  process.stdout.write("smoke: tamper rejected ok\n");

  process.stdout.write("smoke: ALL PASSED\n");
  cleanup();
  process.exit(0);
}

main().catch((e) => {
  process.stderr.write(`smoke error: ${e.stack ?? e}\n`);
  process.exit(1);
});
