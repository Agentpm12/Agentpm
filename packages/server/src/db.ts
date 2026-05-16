import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export type DB = Database.Database;

export function openDb(dbPath: string): DB {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  return db;
}

function migrate(db: DB): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS skill_versions (
      author        TEXT NOT NULL,
      name          TEXT NOT NULL,
      version       TEXT NOT NULL,
      description   TEXT NOT NULL,
      frameworks    TEXT NOT NULL,        -- json array
      tags          TEXT NOT NULL,        -- json array
      triggers      TEXT NOT NULL,        -- json array
      tools         TEXT NOT NULL,        -- json array
      manifest_path TEXT NOT NULL,
      tarball_path  TEXT NOT NULL,
      published_at  INTEGER NOT NULL,
      PRIMARY KEY (author, name, version)
    );

    CREATE INDEX IF NOT EXISTS skill_versions_name_idx
      ON skill_versions (name);
    CREATE INDEX IF NOT EXISTS skill_versions_author_idx
      ON skill_versions (author);

    -- FTS5 keyword index. We index a flat text bag per version.
    CREATE VIRTUAL TABLE IF NOT EXISTS skill_fts USING fts5(
      author UNINDEXED,
      name UNINDEXED,
      version UNINDEXED,
      content,
      tokenize = 'porter unicode61'
    );

    -- Semantic embeddings. Stored as raw Float32 little-endian bytes.
    CREATE TABLE IF NOT EXISTS skill_embeddings (
      author  TEXT NOT NULL,
      name    TEXT NOT NULL,
      version TEXT NOT NULL,
      dim     INTEGER NOT NULL,
      vector  BLOB NOT NULL,
      PRIMARY KEY (author, name, version),
      FOREIGN KEY (author, name, version)
        REFERENCES skill_versions(author, name, version) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS authors (
      pubkey      TEXT PRIMARY KEY,
      handle      TEXT NOT NULL UNIQUE,
      first_seen  INTEGER NOT NULL
    );

    -- Per-version download counter. Bumped on every successful tarball
    -- fetch. Kept in its own row to avoid contention with the read-heavy
    -- skill_versions table.
    CREATE TABLE IF NOT EXISTS downloads (
      author       TEXT NOT NULL,
      name         TEXT NOT NULL,
      version      TEXT NOT NULL,
      count        INTEGER NOT NULL DEFAULT 0,
      last_at      INTEGER,
      PRIMARY KEY (author, name, version),
      FOREIGN KEY (author, name, version)
        REFERENCES skill_versions(author, name, version) ON DELETE CASCADE
    );
  `);
}
