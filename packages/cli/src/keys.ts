import fs from "node:fs";
import path from "node:path";
import { generateKeypair, publicKeyFromPrivate, type Keypair } from "@skillpack/shared";
import { ensureHome, HOME, KEYS_PATH } from "./paths.js";

export interface KeyStore {
  default: Keypair;
  active?: string;          // public key of the active identity
  identities?: Record<string, Keypair>; // label -> keypair (optional)
}

export function loadKeys(): KeyStore | null {
  if (!fs.existsSync(KEYS_PATH)) return null;
  return JSON.parse(fs.readFileSync(KEYS_PATH, "utf8")) as KeyStore;
}

export function saveKeys(store: KeyStore): void {
  ensureHome();
  fs.writeFileSync(KEYS_PATH, JSON.stringify(store, null, 2), { mode: 0o600 });
  try {
    fs.chmodSync(KEYS_PATH, 0o600);
  } catch {
    // Windows: best-effort; ACLs handled at FS layer.
  }
}

export async function initKeys(opts: { force?: boolean } = {}): Promise<KeyStore> {
  if (fs.existsSync(KEYS_PATH) && !opts.force) {
    throw new Error(`keys already exist at ${KEYS_PATH}. Use --force to overwrite.`);
  }
  const kp = await generateKeypair();
  const store: KeyStore = { default: kp, active: kp.publicKey };
  saveKeys(store);
  return store;
}

export async function activeKeypair(): Promise<Keypair> {
  const store = loadKeys();
  if (!store) throw new Error(`no keypair found. Run "skillpack init" first (looked in ${KEYS_PATH}).`);
  if (store.active && store.identities?.[store.active]) return store.identities[store.active];
  // Validate that public matches private — guards against hand-edited files.
  const derived = await publicKeyFromPrivate(store.default.privateKey);
  if (derived !== store.default.publicKey) {
    throw new Error("key store is corrupted: public key does not match private key");
  }
  return store.default;
}

export function keysLocationHint(): string {
  return path.relative(process.cwd(), KEYS_PATH) || KEYS_PATH;
}

export { HOME };
