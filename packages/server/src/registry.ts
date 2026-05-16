import {
  SignedSkillManifestSchema,
  verifyManifest,
  type SignedSkillManifest,
  type Framework,
  type SkillRecord,
  compareVersions,
} from "@skillpack/shared";
import type { DB } from "./db.js";
import { SkillStorage, ConflictError } from "./storage.js";
import { EmbeddingService, vectorToBlob, blobToVector, cosineSimilarity } from "./embeddings.js";

export interface SearchOptions {
  query: string;
  framework?: Framework;
  limit?: number;
  semantic?: boolean;
}

export interface SearchHit extends SkillRecord {
  score: number;
}

export class Registry {
  constructor(
    private readonly db: DB,
    private readonly storage: SkillStorage,
    private readonly embeddings: EmbeddingService,
  ) {}

  async publish(raw: unknown): Promise<{ author: string; name: string; version: string }> {
    const manifest = SignedSkillManifestSchema.parse(raw);
    const ok = await verifyManifest(manifest);
    if (!ok) throw new AuthError("invalid signature");

    const author = pubkeyToHandle(manifest.author_pubkey);
    const spec = { author, name: manifest.name, version: manifest.version };

    const existing = this.db
      .prepare("SELECT 1 FROM skill_versions WHERE author=? AND name=? AND version=?")
      .get(author, manifest.name, manifest.version);
    if (existing) {
      throw new ConflictError(`version already exists: ${author}/${manifest.name}@${manifest.version}`);
    }

    // Ownership: the first key to publish <handle>/<name> owns the namespace.
    // All later versions must be signed by the same key. Handle collisions
    // between different pubkeys are vanishingly unlikely (96 bits of entropy)
    // but we still verify against the original author_pubkey, not the handle.
    const firstVersion = this.db
      .prepare("SELECT version FROM skill_versions WHERE author=? AND name=? ORDER BY published_at ASC LIMIT 1")
      .get(author, manifest.name) as { version?: string } | undefined;
    if (firstVersion?.version) {
      const previous = await this.storage.readManifest({
        author,
        name: manifest.name,
        version: firstVersion.version,
      });
      if (previous && previous.author_pubkey !== manifest.author_pubkey) {
        throw new AuthError(`name ${author}/${manifest.name} owned by a different key`);
      }
    } else {
      this.db
        .prepare("INSERT OR IGNORE INTO authors (pubkey, handle, first_seen) VALUES (?, ?, ?)")
        .run(manifest.author_pubkey, author, Date.now());
    }

    const { manifestPath, tarballPath } = await this.storage.write(spec, manifest);

    const stmt = this.db.prepare(`
      INSERT INTO skill_versions (
        author, name, version, description, frameworks, tags, triggers, tools,
        manifest_path, tarball_path, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      author,
      manifest.name,
      manifest.version,
      manifest.description,
      JSON.stringify(manifest.frameworks),
      JSON.stringify(manifest.tags ?? []),
      JSON.stringify(manifest.trigger_patterns),
      JSON.stringify(manifest.tools_required ?? []),
      manifestPath,
      tarballPath,
      Date.now(),
    );

    const ftsContent = [
      manifest.name,
      manifest.description,
      manifest.trigger_patterns.join(" "),
      (manifest.tags ?? []).join(" "),
      (manifest.tools_required ?? []).join(" "),
      manifest.readme ?? "",
    ].join("\n");

    this.db
      .prepare("INSERT INTO skill_fts (author, name, version, content) VALUES (?, ?, ?, ?)")
      .run(author, manifest.name, manifest.version, ftsContent);

    if (this.embeddings.isEnabled()) {
      const vector = await this.embeddings.embed(EmbeddingService.skillText(manifest));
      this.db
        .prepare(`
          INSERT OR REPLACE INTO skill_embeddings (author, name, version, dim, vector)
          VALUES (?, ?, ?, ?, ?)
        `)
        .run(author, manifest.name, manifest.version, vector.length, vectorToBlob(vector));
    }

    return spec;
  }

  listVersions(author: string, name: string): SkillRecord[] {
    const rows = this.db
      .prepare(`
        SELECT author, name, version, description, frameworks, tags, triggers, tools, published_at
        FROM skill_versions WHERE author=? AND name=?
      `)
      .all(author, name) as RawRow[];
    return rows.map(rowToRecord).sort((a, b) => compareVersions(a.version, b.version));
  }

  async getManifest(author: string, name: string, version: string): Promise<SignedSkillManifest | null> {
    return this.storage.readManifest({ author, name, version });
  }

  tarballPathFor(author: string, name: string, version: string): string | null {
    const row = this.db
      .prepare("SELECT tarball_path FROM skill_versions WHERE author=? AND name=? AND version=?")
      .get(author, name, version) as { tarball_path?: string } | undefined;
    return row?.tarball_path ?? null;
  }

  recordDownload(author: string, name: string, version: string): void {
    this.db
      .prepare(`
        INSERT INTO downloads (author, name, version, count, last_at)
        VALUES (?, ?, ?, 1, ?)
        ON CONFLICT(author, name, version) DO UPDATE SET
          count = count + 1,
          last_at = excluded.last_at
      `)
      .run(author, name, version, Date.now());
  }

  downloadStats(author: string, name: string): { total: number; per_version: Record<string, number> } {
    const rows = this.db
      .prepare("SELECT version, count FROM downloads WHERE author=? AND name=?")
      .all(author, name) as Array<{ version: string; count: number }>;
    const per_version: Record<string, number> = {};
    let total = 0;
    for (const r of rows) {
      per_version[r.version] = r.count;
      total += r.count;
    }
    return { total, per_version };
  }

  async search(opts: SearchOptions): Promise<SearchHit[]> {
    const limit = Math.min(opts.limit ?? 20, 100);
    const fw = opts.framework;
    const q = opts.query.trim();

    const keywordHits = q ? this.keywordSearch(q, fw, limit * 3) : this.recent(fw, limit * 3);
    if (!opts.semantic || !q || !this.embeddings.isEnabled()) {
      const filtered = onlyLatestPerSkill(keywordHits);
      return filtered.slice(0, limit).map((row, idx) => ({ ...rowToRecord(row), score: 1 - idx / filtered.length }));
    }

    const queryVec = await this.embeddings.embed(q);
    const candidates = onlyLatestPerSkill([
      ...keywordHits,
      ...this.recent(fw, 200),
    ]);
    const vectorRows = this.db
      .prepare("SELECT author, name, version, vector FROM skill_embeddings")
      .all() as Array<{ author: string; name: string; version: string; vector: Buffer }>;
    const vectors = new Map<string, Float32Array>();
    for (const r of vectorRows) vectors.set(`${r.author}/${r.name}@${r.version}`, blobToVector(r.vector));

    const KEYWORD_W = 0.4;
    const SEMANTIC_W = 0.6;
    const keywordRank = new Map<string, number>();
    keywordHits.forEach((row, idx) => {
      keywordRank.set(`${row.author}/${row.name}@${row.version}`, 1 - idx / Math.max(keywordHits.length, 1));
    });

    const scored = candidates.map((row) => {
      const key = `${row.author}/${row.name}@${row.version}`;
      const vec = vectors.get(key);
      const semScore = vec ? (cosineSimilarity(queryVec, vec) + 1) / 2 : 0;
      const kwScore = keywordRank.get(key) ?? 0;
      return { row, score: KEYWORD_W * kwScore + SEMANTIC_W * semScore };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(({ row, score }) => ({ ...rowToRecord(row), score }));
  }

  private keywordSearch(q: string, fw: Framework | undefined, limit: number): RawRow[] {
    const sanitized = q.replace(/["']/g, " ").trim();
    const ftsQuery = sanitized
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => `${escapeFts(t)}*`)
      .join(" OR ");
    if (!ftsQuery) return this.recent(fw, limit);
    const sql = `
      SELECT v.author, v.name, v.version, v.description, v.frameworks, v.tags, v.triggers, v.tools, v.published_at
      FROM skill_fts f
      JOIN skill_versions v
        ON v.author = f.author AND v.name = f.name AND v.version = f.version
      WHERE skill_fts MATCH ?
      ORDER BY rank
      LIMIT ?
    `;
    const rows = this.db.prepare(sql).all(ftsQuery, limit) as RawRow[];
    return fw ? rows.filter((r) => (JSON.parse(r.frameworks) as string[]).includes(fw)) : rows;
  }

  private recent(fw: Framework | undefined, limit: number): RawRow[] {
    const rows = this.db
      .prepare(`
        SELECT author, name, version, description, frameworks, tags, triggers, tools, published_at
        FROM skill_versions ORDER BY published_at DESC LIMIT ?
      `)
      .all(limit) as RawRow[];
    return fw ? rows.filter((r) => (JSON.parse(r.frameworks) as string[]).includes(fw)) : rows;
  }
}

function escapeFts(token: string): string {
  return token.replace(/[^A-Za-z0-9_-]/g, "");
}

function pubkeyToHandle(pubkey: string): string {
  // first 12 hex chars after the prefix; deterministic and short.
  return pubkey.slice("ed25519:".length, "ed25519:".length + 12);
}

interface RawRow {
  author: string;
  name: string;
  version: string;
  description: string;
  frameworks: string;
  tags: string;
  triggers: string;
  tools: string;
  published_at: number;
}

function rowToRecord(r: RawRow): SkillRecord {
  return {
    author: r.author,
    name: r.name,
    version: r.version,
    description: r.description,
    frameworks: JSON.parse(r.frameworks) as Framework[],
    tags: JSON.parse(r.tags),
    trigger_patterns: JSON.parse(r.triggers),
    tools_required: JSON.parse(r.tools),
    published_at: r.published_at,
  };
}

function onlyLatestPerSkill(rows: RawRow[]): RawRow[] {
  const best = new Map<string, RawRow>();
  for (const r of rows) {
    const key = `${r.author}/${r.name}`;
    const cur = best.get(key);
    if (!cur || compareVersions(r.version, cur.version) > 0) best.set(key, r);
  }
  return [...best.values()];
}

export class AuthError extends Error {
  readonly status = 401;
}

export { ConflictError };
