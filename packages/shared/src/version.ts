/** Lightweight semver comparator — registry only needs ordering, not range matching. */

export interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

const RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

export function parseVersion(v: string): ParsedVersion {
  const m = RE.exec(v);
  if (!m) throw new Error(`invalid semver: ${v}`);
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split(".") : [],
  };
}

export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;
  // a release version has higher precedence than a prerelease of the same triple.
  if (pa.prerelease.length === 0 && pb.prerelease.length > 0) return 1;
  if (pa.prerelease.length > 0 && pb.prerelease.length === 0) return -1;
  const n = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < n; i++) {
    const ai = pa.prerelease[i];
    const bi = pb.prerelease[i];
    if (ai === undefined) return -1;
    if (bi === undefined) return 1;
    const an = Number(ai);
    const bn = Number(bi);
    const aIsNum = !Number.isNaN(an);
    const bIsNum = !Number.isNaN(bn);
    if (aIsNum && bIsNum) {
      if (an !== bn) return an - bn;
    } else if (aIsNum) return -1;
    else if (bIsNum) return 1;
    else if (ai !== bi) return ai < bi ? -1 : 1;
  }
  return 0;
}

export function latestVersion(versions: string[]): string | null {
  if (versions.length === 0) return null;
  return [...versions].sort(compareVersions).pop()!;
}
