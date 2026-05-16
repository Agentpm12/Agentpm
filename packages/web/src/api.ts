import type { SignedSkillManifest, SkillRecord } from "@skillpack/shared";

const BASE = "/v1";

export async function search(q: string, framework?: string, limit = 20): Promise<{ results: SkillRecord[] }> {
  const params = new URLSearchParams({ q });
  if (framework) params.set("framework", framework);
  if (limit) params.set("limit", String(limit));
  const res = await fetch(`${BASE}/skills/search?${params}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function getSkill(author: string, name: string): Promise<{ latest: string; versions: SkillRecord[] }> {
  const res = await fetch(`${BASE}/skills/${author}/${name}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function getManifest(author: string, name: string, version: string): Promise<SignedSkillManifest> {
  const res = await fetch(`${BASE}/skills/${author}/${name}/${version}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function downloadUrl(author: string, name: string, version: string): string {
  return `${BASE}/skills/${author}/${name}/${version}/download`;
}
