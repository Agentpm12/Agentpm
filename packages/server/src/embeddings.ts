/**
 * Local semantic embeddings via @xenova/transformers (all-MiniLM-L6-v2).
 *
 * The model loads lazily on first use — startup stays fast and embedding
 * is skippable in test or CI environments via SKILLPACK_DISABLE_EMBEDDINGS=1.
 */

import type { SkillManifestCore } from "@skillpack/shared";

export const EMBED_DIM = 384;

type Pipeline = (text: string, opts?: { pooling?: string; normalize?: boolean }) => Promise<{ data: Float32Array }>;

export class EmbeddingService {
  private modelPromise: Promise<Pipeline> | null = null;

  constructor(private readonly modelName: string, private readonly enabled: boolean) {}

  isEnabled(): boolean {
    return this.enabled;
  }

  private async load(): Promise<Pipeline> {
    if (!this.modelPromise) {
      this.modelPromise = (async () => {
        const { pipeline, env } = await import("@xenova/transformers");
        env.allowLocalModels = true;
        env.allowRemoteModels = true;
        const pipe = await pipeline("feature-extraction", this.modelName);
        return pipe as unknown as Pipeline;
      })();
    }
    return this.modelPromise;
  }

  async embed(text: string): Promise<Float32Array> {
    if (!this.enabled) {
      return new Float32Array(EMBED_DIM);
    }
    const pipe = await this.load();
    const output = await pipe(text, { pooling: "mean", normalize: true });
    return new Float32Array(output.data);
  }

  static skillText(m: SkillManifestCore): string {
    return [
      m.name,
      m.description,
      m.trigger_patterns.join(" "),
      (m.tags ?? []).join(" "),
      (m.tools_required ?? []).join(" "),
    ]
      .filter(Boolean)
      .join("\n");
  }
}

export function vectorToBlob(v: Float32Array): Buffer {
  return Buffer.from(v.buffer, v.byteOffset, v.byteLength);
}

export function blobToVector(buf: Buffer): Float32Array {
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
}

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}
