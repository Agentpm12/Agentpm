#!/usr/bin/env node
/**
 * MCP server exposing the registry to agents inside their own loop.
 *
 * Tools:
 *   - search_skills(query, framework?, limit?, semantic?)
 *   - get_skill(author, name, version?)
 *
 * Transport: stdio. Run via `pnpm --filter @skillpack/server mcp` or
 * `node packages/server/dist/mcp.js`.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "./config.js";
import { openDb } from "./db.js";
import { SkillStorage } from "./storage.js";
import { EmbeddingService } from "./embeddings.js";
import { Registry } from "./registry.js";
import { compareVersions, FrameworkSchema, verifyManifest } from "@skillpack/shared";

const config = loadConfig();
const db = openDb(config.dbPath);
const storage = new SkillStorage(config.skillsDir);
const embeddings = new EmbeddingService(config.embeddingModel, config.enableEmbeddings);
const registry = new Registry(db, storage, embeddings);

const server = new Server(
  { name: "skillpack", version: "0.1.0" },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "search_skills",
      description: "Search the Skillpack registry by keyword and/or semantic similarity.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Free-text query" },
          framework: {
            type: "string",
            enum: ["hermes", "openclaw", "openhuman", "generic"],
            description: "Filter by target framework",
          },
          limit: { type: "number", default: 10 },
          semantic: { type: "boolean", default: true },
        },
        required: ["query"],
      },
    },
    {
      name: "get_skill",
      description: "Fetch a skill manifest by author/name and optional version (defaults to latest).",
      inputSchema: {
        type: "object",
        properties: {
          author: { type: "string" },
          name: { type: "string" },
          version: { type: "string" },
        },
        required: ["author", "name"],
      },
    },
    {
      name: "install_skill",
      description:
        "Download a skill, verify its signature, and write it to the local install root. " +
        "Returns the on-disk path. Use this when the agent has chosen a skill and wants to run it.",
      inputSchema: {
        type: "object",
        properties: {
          author: { type: "string" },
          name: { type: "string" },
          version: { type: "string", description: "Defaults to latest" },
          install_root: {
            type: "string",
            description:
              "Directory to install into. Defaults to $SKILLPACK_HOME/skills or ~/.skillpack/skills",
          },
        },
        required: ["author", "name"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;
  if (name === "search_skills") {
    const a = args as { query: string; framework?: string; limit?: number; semantic?: boolean };
    const framework = a.framework ? FrameworkSchema.parse(a.framework) : undefined;
    const hits = await registry.search({
      query: a.query,
      framework,
      limit: a.limit ?? 10,
      semantic: a.semantic ?? true,
    });
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            hits.map((h) => ({
              ref: `${h.author}/${h.name}@${h.version}`,
              description: h.description,
              frameworks: h.frameworks,
              score: Number(h.score.toFixed(3)),
            })),
            null,
            2,
          ),
        },
      ],
    };
  }
  if (name === "get_skill") {
    const a = args as { author: string; name: string; version?: string };
    const versions = registry.listVersions(a.author, a.name);
    if (versions.length === 0) {
      return { content: [{ type: "text", text: `not found: ${a.author}/${a.name}` }], isError: true };
    }
    const target =
      a.version ?? [...versions].sort((x, y) => compareVersions(x.version, y.version)).pop()!.version;
    const manifest = await registry.getManifest(a.author, a.name, target);
    if (!manifest) {
      return { content: [{ type: "text", text: `not found: ${a.author}/${a.name}@${target}` }], isError: true };
    }
    return { content: [{ type: "text", text: JSON.stringify(manifest, null, 2) }] };
  }
  if (name === "install_skill") {
    const a = args as { author: string; name: string; version?: string; install_root?: string };
    const versions = registry.listVersions(a.author, a.name);
    if (versions.length === 0) {
      return { content: [{ type: "text", text: `not found: ${a.author}/${a.name}` }], isError: true };
    }
    const target =
      a.version ?? [...versions].sort((x, y) => compareVersions(x.version, y.version)).pop()!.version;
    const manifest = await registry.getManifest(a.author, a.name, target);
    if (!manifest) {
      return { content: [{ type: "text", text: `not found: ${a.author}/${a.name}@${target}` }], isError: true };
    }
    const ok = await verifyManifest(manifest);
    if (!ok) {
      return {
        content: [{ type: "text", text: `signature verification FAILED for ${a.author}/${a.name}@${target}` }],
        isError: true,
      };
    }
    const root =
      a.install_root ??
      process.env.SKILLPACK_HOME ??
      path.join(os.homedir(), ".skillpack");
    const dest = path.join(root, "skills", a.author, a.name, target);
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, "skill.json"), JSON.stringify(manifest, null, 2));
    if (manifest.readme) fs.writeFileSync(path.join(dest, "README.md"), manifest.readme);
    registry.recordDownload(a.author, a.name, target);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            { installed: `${a.author}/${a.name}@${target}`, path: dest, signature: "verified" },
            null,
            2,
          ),
        },
      ],
    };
  }
  return { content: [{ type: "text", text: `unknown tool: ${name}` }], isError: true };
});

const transport = new StdioServerTransport();
server.connect(transport).catch((err) => {
  process.stderr.write(`MCP server error: ${(err as Error).stack ?? err}\n`);
  process.exit(1);
});
