/**
 * Canonical JSON: deterministic key ordering, no whitespace, UTF-8.
 *
 * Why: signatures must be reproducible. We sign the canonical bytes so
 * any client/server can recompute the same hash from the same logical
 * object regardless of key ordering or formatting.
 */

export function canonicalize(value: unknown): string {
  return stringify(value);
}

export function canonicalBytes(value: unknown): Uint8Array {
  return new TextEncoder().encode(canonicalize(value));
}

function stringify(v: unknown): string {
  if (v === null) return "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) {
      throw new Error("canonical JSON: non-finite number");
    }
    return numberToString(v);
  }
  if (typeof v === "string") return jsonString(v);
  if (Array.isArray(v)) {
    return "[" + v.map(stringify).join(",") + "]";
  }
  if (typeof v === "object") {
    const obj = v as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort();
    return (
      "{" +
      keys.map((k) => jsonString(k) + ":" + stringify(obj[k])).join(",") +
      "}"
    );
  }
  throw new Error(`canonical JSON: unsupported type ${typeof v}`);
}

function numberToString(n: number): string {
  if (Number.isInteger(n) && Math.abs(n) < 1e21) return n.toFixed(0);
  return String(n);
}

function jsonString(s: string): string {
  let out = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 0x22) out += '\\"';
    else if (c === 0x5c) out += "\\\\";
    else if (c === 0x08) out += "\\b";
    else if (c === 0x09) out += "\\t";
    else if (c === 0x0a) out += "\\n";
    else if (c === 0x0c) out += "\\f";
    else if (c === 0x0d) out += "\\r";
    else if (c < 0x20) out += "\\u" + c.toString(16).padStart(4, "0");
    else out += s[i];
  }
  out += '"';
  return out;
}

/**
 * Strip the signature field for signing — the signature can't cover itself.
 */
export function stripSignature<T extends Record<string, unknown>>(obj: T): Omit<T, "signature"> {
  const { signature: _drop, ...rest } = obj;
  return rest;
}
