import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface ServerConfig {
  port: number;
  host: string;
  dataDir: string;
  dbPath: string;
  skillsDir: string;
  enableEmbeddings: boolean;
  embeddingModel: string;
  corsOrigin: string | string[] | boolean;
}

export function loadConfig(): ServerConfig {
  const root = process.env.SKILLHUB_DATA_DIR
    ? path.resolve(process.env.SKILLHUB_DATA_DIR)
    : path.resolve(__dirname, "..", "..", "..", "data");
  return {
    port: Number(process.env.PORT ?? 3030),
    host: process.env.HOST ?? "127.0.0.1",
    dataDir: root,
    dbPath: path.join(root, "skillhub.db"),
    skillsDir: path.join(root, "skills"),
    enableEmbeddings: process.env.SKILLHUB_DISABLE_EMBEDDINGS !== "1",
    embeddingModel: process.env.SKILLHUB_EMBED_MODEL ?? "Xenova/all-MiniLM-L6-v2",
    corsOrigin: process.env.SKILLHUB_CORS ?? true,
  };
}
