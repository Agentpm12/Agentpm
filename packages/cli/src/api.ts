import type { SignedSkillManifest, SkillRecord } from "@skillpack/shared";

export class ApiClient {
  constructor(private readonly registry: string) {}

  async publish(manifest: SignedSkillManifest): Promise<{ author: string; name: string; version: string }> {
    const res = await fetch(`${this.registry}/v1/skills`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(manifest),
    });
    if (!res.ok) throw new ApiError(res.status, await safeBody(res));
    return (await res.json()) as { author: string; name: string; version: string };
  }

  async search(query: string, opts: { framework?: string; limit?: number; semantic?: boolean } = {}): Promise<SkillRecord[]> {
    const params = new URLSearchParams({ q: query });
    if (opts.framework) params.set("framework", opts.framework);
    if (opts.limit) params.set("limit", String(opts.limit));
    if (opts.semantic === false) params.set("semantic", "0");
    const res = await fetch(`${this.registry}/v1/skills/search?${params}`);
    if (!res.ok) throw new ApiError(res.status, await safeBody(res));
    const body = (await res.json()) as { results: SkillRecord[] };
    return body.results;
  }

  async info(author: string, name: string): Promise<{ author: string; name: string; latest: string; versions: SkillRecord[] }> {
    const res = await fetch(`${this.registry}/v1/skills/${author}/${name}`);
    if (!res.ok) throw new ApiError(res.status, await safeBody(res));
    return (await res.json()) as { author: string; name: string; latest: string; versions: SkillRecord[] };
  }

  async manifest(author: string, name: string, version: string): Promise<SignedSkillManifest> {
    const res = await fetch(`${this.registry}/v1/skills/${author}/${name}/${version}`);
    if (!res.ok) throw new ApiError(res.status, await safeBody(res));
    return (await res.json()) as SignedSkillManifest;
  }

  async download(author: string, name: string, version: string): Promise<Buffer> {
    const res = await fetch(`${this.registry}/v1/skills/${author}/${name}/${version}/download`);
    if (!res.ok) throw new ApiError(res.status, await safeBody(res));
    return Buffer.from(await res.arrayBuffer());
  }
}

async function safeBody(res: Response): Promise<string> {
  try {
    const text = await res.text();
    try {
      return (JSON.parse(text) as { error?: string }).error ?? text;
    } catch {
      return text;
    }
  } catch {
    return res.statusText;
  }
}

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(`HTTP ${status}: ${message}`);
  }
}
