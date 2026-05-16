import * as ed from "@noble/ed25519";
import { sha512 } from "@noble/hashes/sha512";
import { canonicalBytes, stripSignature } from "./canonical.js";
import type { SignedSkillManifest, SkillManifestCore } from "./manifest.js";

// @noble/ed25519 v2 ESM requires this for sync verify on some envs.
ed.etc.sha512Sync = (...m) => sha512(ed.etc.concatBytes(...m));

export interface Keypair {
  publicKey: string;   // "ed25519:<64-hex>"
  privateKey: string;  // "ed25519:<64-hex>" (32-byte seed, hex-encoded)
}

export async function generateKeypair(): Promise<Keypair> {
  const sk = ed.utils.randomPrivateKey();
  const pk = await ed.getPublicKeyAsync(sk);
  return {
    publicKey: "ed25519:" + bytesToHex(pk),
    privateKey: "ed25519:" + bytesToHex(sk),
  };
}

export async function publicKeyFromPrivate(privateKey: string): Promise<string> {
  const sk = parseKey(privateKey, 32);
  const pk = await ed.getPublicKeyAsync(sk);
  return "ed25519:" + bytesToHex(pk);
}

export async function signManifest(
  manifest: SkillManifestCore,
  privateKey: string,
): Promise<SignedSkillManifest> {
  const sk = parseKey(privateKey, 32);
  const message = canonicalBytes(stripSignature(manifest as Record<string, unknown>));
  const sig = await ed.signAsync(message, sk);
  return { ...manifest, signature: "ed25519:" + bytesToHex(sig) };
}

export async function verifyManifest(signed: SignedSkillManifest): Promise<boolean> {
  try {
    const pubkey = parseKey(signed.author_pubkey, 32);
    const sig = parseKey(signed.signature, 64);
    const message = canonicalBytes(stripSignature(signed as Record<string, unknown>));
    return await ed.verifyAsync(sig, message, pubkey);
  } catch {
    return false;
  }
}

function parseKey(prefixed: string, expectedLen: number): Uint8Array {
  const m = prefixed.match(/^ed25519:([0-9a-f]+)$/i);
  if (!m) throw new Error("malformed ed25519 key/signature");
  const bytes = hexToBytes(m[1]);
  if (bytes.length !== expectedLen) {
    throw new Error(`expected ${expectedLen} bytes, got ${bytes.length}`);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) throw new Error("odd-length hex");
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export { bytesToHex, hexToBytes };
