import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import fs from "node:fs";
import { Registry, AuthError, ConflictError } from "./registry.js";
import { openDb } from "./db.js";
import { SkillStorage } from "./storage.js";
import { EmbeddingService } from "./embeddings.js";
import type { ServerConfig } from "./config.js";
import { compareVersions, FrameworkSchema } from "@skillpack/shared";
import { ZodError } from "zod";

export interface ServerHandle {
  app: FastifyInstance;
  registry: Registry;
}

export async function buildServer(config: ServerConfig): Promise<ServerHandle> {
  const db = openDb(config.dbPath);
  const storage = new SkillStorage(config.skillsDir);
  const embeddings = new EmbeddingService(config.embeddingModel, config.enableEmbeddings);
  const registry = new Registry(db, storage, embeddings);

  const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? "info" } });
  await app.register(cors, { origin: config.corsOrigin });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: "invalid manifest", issues: err.issues });
    }
    const status =
      (err as { status?: number }).status ??
      (err.validation ? 400 : err.statusCode ?? 500);
    reply.status(status).send({ error: err.message, code: (err as { code?: string }).code });
  });

  app.get("/v1/health", async () => ({ ok: true, embeddings: embeddings.isEnabled() }));

  app.post("/v1/skills", async (req, reply) => {
    try {
      const result = await registry.publish(req.body);
      reply.status(201).send(result);
    } catch (e) {
      if (e instanceof AuthError) return reply.status(401).send({ error: e.message });
      if (e instanceof ConflictError) return reply.status(409).send({ error: e.message });
      throw e;
    }
  });

  app.get("/v1/skills/search", async (req) => {
    const q = (req.query as { q?: string }).q ?? "";
    const fwRaw = (req.query as { framework?: string }).framework;
    const semantic = (req.query as { semantic?: string }).semantic !== "0";
    const limit = Number((req.query as { limit?: string }).limit ?? 20);
    const framework = fwRaw ? FrameworkSchema.parse(fwRaw) : undefined;
    const hits = await registry.search({ query: q, framework, limit, semantic });
    return { results: hits, query: q, framework };
  });

  app.get("/v1/skills/:author/:name", async (req, reply) => {
    const { author, name } = req.params as { author: string; name: string };
    const versions = registry.listVersions(author, name);
    if (versions.length === 0) return reply.status(404).send({ error: "skill not found" });
    const latest = [...versions].sort((a, b) => compareVersions(a.version, b.version)).pop()!;
    const downloads = registry.downloadStats(author, name);
    return { author, name, latest: latest.version, versions, downloads };
  });

  app.get("/v1/skills/:author/:name/:version", async (req, reply) => {
    const { author, name, version } = req.params as Record<string, string>;
    const manifest = await registry.getManifest(author, name, version);
    if (!manifest) return reply.status(404).send({ error: "version not found" });
    return manifest;
  });

  app.get("/v1/skills/:author/:name/:version/download", async (req, reply) => {
    const { author, name, version } = req.params as Record<string, string>;
    const tarball = registry.tarballPathFor(author, name, version);
    if (!tarball || !fs.existsSync(tarball)) return reply.status(404).send({ error: "tarball not found" });
    registry.recordDownload(author, name, version);
    reply.header("Content-Type", "application/gzip");
    reply.header("Content-Disposition", `attachment; filename="${name}-${version}.tgz"`);
    return reply.send(fs.createReadStream(tarball));
  });

  return { app, registry };
}
