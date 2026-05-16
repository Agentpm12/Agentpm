import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import * as tar from "tar-stream";
import { Readable } from "node:stream";
import { createGzip, createGunzip } from "node:zlib";
import type { SignedSkillManifest } from "@skillpack/shared";

export interface PathSpec {
  author: string;
  name: string;
  version: string;
}

export class SkillStorage {
  constructor(private readonly root: string) {
    fs.mkdirSync(root, { recursive: true });
  }

  versionDir({ author, name, version }: PathSpec): string {
    return path.join(this.root, sanitize(author), sanitize(name), sanitize(version));
  }

  manifestPath(spec: PathSpec): string {
    return path.join(this.versionDir(spec), "skill.json");
  }

  tarballPath(spec: PathSpec): string {
    return path.join(this.versionDir(spec), "skill.tgz");
  }

  async write(spec: PathSpec, manifest: SignedSkillManifest): Promise<{ manifestPath: string; tarballPath: string }> {
    const dir = this.versionDir(spec);
    if (fs.existsSync(dir)) {
      throw new ConflictError(`version already exists: ${spec.author}/${spec.name}@${spec.version}`);
    }
    fs.mkdirSync(dir, { recursive: true });
    const manifestPath = this.manifestPath(spec);
    const tarballPath = this.tarballPath(spec);
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    await this.packTarball(manifest, tarballPath);
    return { manifestPath, tarballPath };
  }

  async readManifest(spec: PathSpec): Promise<SignedSkillManifest | null> {
    const p = this.manifestPath(spec);
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, "utf8")) as SignedSkillManifest;
  }

  private async packTarball(manifest: SignedSkillManifest, outPath: string): Promise<void> {
    const pack = tar.pack();
    pack.entry({ name: "skill.json" }, JSON.stringify(manifest, null, 2));
    if (manifest.readme) {
      pack.entry({ name: "README.md" }, manifest.readme);
    }
    pack.finalize();
    await pipeline(pack, createGzip(), fs.createWriteStream(outPath));
  }
}

function sanitize(part: string): string {
  if (part.includes("..") || part.includes("/") || part.includes("\\") || part.includes("\0")) {
    throw new Error(`invalid path component: ${part}`);
  }
  return part;
}

export class ConflictError extends Error {
  readonly status = 409;
}

export async function unpackTarball(buffer: Buffer): Promise<{ files: Record<string, string> }> {
  const extract = tar.extract();
  const files: Record<string, string> = {};
  extract.on("entry", (header, stream, next) => {
    const chunks: Buffer[] = [];
    stream.on("data", (c) => chunks.push(c as Buffer));
    stream.on("end", () => {
      files[header.name] = Buffer.concat(chunks).toString("utf8");
      next();
    });
    stream.resume();
  });
  await pipeline(Readable.from(buffer), createGunzip(), extract);
  return { files };
}
