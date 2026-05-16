import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canonicalize,
  generateKeypair,
  signManifest,
  verifyManifest,
  SkillManifestCoreSchema,
} from "../src/index.js";

test("canonical: deterministic key ordering", () => {
  const a = canonicalize({ b: 2, a: 1, c: [3, { y: 2, x: 1 }] });
  const b = canonicalize({ c: [3, { x: 1, y: 2 }], a: 1, b: 2 });
  assert.equal(a, b);
});

test("canonical: strips undefined, preserves null", () => {
  assert.equal(canonicalize({ a: undefined, b: null }), '{"b":null}');
});

test("sign/verify round-trip", async () => {
  const kp = await generateKeypair();
  const core = SkillManifestCoreSchema.parse({
    name: "test-skill",
    version: "0.1.0",
    author_pubkey: kp.publicKey,
    description: "a test skill",
    trigger_patterns: ["do the test"],
    frameworks: ["generic"],
    steps: [{ description: "run" }],
  });
  const signed = await signManifest(core, kp.privateKey);
  assert.equal(await verifyManifest(signed), true);
});

test("verify fails when payload is tampered", async () => {
  const kp = await generateKeypair();
  const core = SkillManifestCoreSchema.parse({
    name: "test-skill",
    version: "0.1.0",
    author_pubkey: kp.publicKey,
    description: "original",
    trigger_patterns: ["go"],
    frameworks: ["generic"],
    steps: [{ description: "run" }],
  });
  const signed = await signManifest(core, kp.privateKey);
  const tampered = { ...signed, description: "MITM" };
  assert.equal(await verifyManifest(tampered), false);
});
