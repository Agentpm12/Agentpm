import { z } from "zod";

export const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
export const NAME_RE = /^[a-z0-9][a-z0-9-_]{1,63}$/;
export const PUBKEY_RE = /^ed25519:[0-9a-f]{64}$/;
export const SIG_RE = /^ed25519:[0-9a-f]{128}$/;

export const ParameterSchema = z.object({
  type: z.enum(["string", "number", "boolean", "array", "object"]),
  description: z.string().max(500).optional(),
  required: z.boolean().optional().default(false),
  default: z.any().optional(),
  enum: z.array(z.any()).optional(),
});

export const StepSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  description: z.string().max(500).optional(),
  tool: z.string().min(1).max(64).optional(),
  action: z.string().min(1).max(2048).optional(),
  inputs: z.record(z.any()).optional(),
  condition: z.string().max(512).optional(),
});

export const FrameworkSchema = z.enum([
  "hermes",
  "openclaw",
  "openhuman",
  "generic",
]);

export const SkillManifestCoreSchema = z.object({
  name: z.string().regex(NAME_RE, "name must be lowercase alphanumeric"),
  version: z.string().regex(SEMVER_RE, "version must be semver"),
  author_pubkey: z.string().regex(PUBKEY_RE, "author_pubkey must be ed25519:<64-hex>"),
  description: z.string().min(1).max(2000),
  trigger_patterns: z.array(z.string().min(1).max(500)).min(1).max(32),
  frameworks: z.array(FrameworkSchema).min(1),
  parameters: z.record(ParameterSchema).optional().default({}),
  steps: z.array(StepSchema).min(1).max(128),
  tools_required: z.array(z.string().min(1).max(64)).optional().default([]),
  tags: z.array(z.string().min(1).max(32)).optional().default([]),
  homepage: z.string().url().optional(),
  license: z.string().max(64).optional().default("MIT"),
  readme: z.string().max(50_000).optional(),
});

export const SignedSkillManifestSchema = SkillManifestCoreSchema.extend({
  signature: z.string().regex(SIG_RE, "signature must be ed25519:<128-hex>"),
});

export type SkillManifestCore = z.infer<typeof SkillManifestCoreSchema>;
export type SignedSkillManifest = z.infer<typeof SignedSkillManifestSchema>;
export type Parameter = z.infer<typeof ParameterSchema>;
export type Step = z.infer<typeof StepSchema>;
export type Framework = z.infer<typeof FrameworkSchema>;

export interface SkillRecord {
  author: string;
  name: string;
  version: string;
  description: string;
  frameworks: Framework[];
  tags: string[];
  trigger_patterns: string[];
  tools_required: string[];
  published_at: number;
}
