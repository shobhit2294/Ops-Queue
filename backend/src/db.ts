import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export type DB = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agents (
  id       TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  skills   TEXT NOT NULL,                      -- JSON array, e.g. ["api","ui"]
  capacity INTEGER NOT NULL CHECK (capacity >= 0)
);

CREATE TABLE IF NOT EXISTS requests (
  id                 TEXT PRIMARY KEY,
  title              TEXT NOT NULL CHECK (length(title) BETWEEN 3 AND 120),
  priority           INTEGER NOT NULL CHECK (priority IN (1,2,3)),
  skill              TEXT NOT NULL CHECK (skill IN ('api','ui','data','security')),
  effort_points      INTEGER NOT NULL CHECK (effort_points BETWEEN 1 AND 5),
  created_at         TEXT NOT NULL,            -- ISO-8601 UTC
  assigned_agent_id  TEXT REFERENCES agents(id),
  unassigned_reason  TEXT CHECK (unassigned_reason IN ('no_matching_skill','no_capacity')),
  -- a request is either assigned (no reason) or not (reason optional until first run)
  CHECK (assigned_agent_id IS NULL OR unassigned_reason IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_requests_priority ON requests(priority);
CREATE INDEX IF NOT EXISTS idx_requests_agent    ON requests(assigned_agent_id);
`;

interface SeedFile {
  agents: { id: string; name: string; skills: string[]; capacity: number }[];
  requests: {
    id: string;
    title: string;
    priority: number;
    skill: string;
    effortPoints: number;
    createdAt: string;
  }[];
}

export const DEFAULT_SEED_PATH = path.resolve(__dirname, "..", "data", "seed.json");


export function openDatabase(dbPath: string, seedPath: string = DEFAULT_SEED_PATH): DB {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  seedIfFirstRun(db, seedPath);
  return db;
}

function seedIfFirstRun(db: DB, seedPath: string): void {
  const already = db.prepare("SELECT value FROM meta WHERE key = 'seeded'").get();
  if (already) return;

  const seed: SeedFile = JSON.parse(fs.readFileSync(seedPath, "utf8"));

  const insertAgent = db.prepare(
    "INSERT INTO agents (id, name, skills, capacity) VALUES (@id, @name, @skills, @capacity)"
  );
  const insertRequest = db.prepare(
    `INSERT INTO requests (id, title, priority, skill, effort_points, created_at)
     VALUES (@id, @title, @priority, @skill, @effortPoints, @createdAt)`
  );

  db.transaction(() => {
    for (const a of seed.agents) {
      insertAgent.run({ ...a, skills: JSON.stringify(a.skills) });
    }
    for (const r of seed.requests) {
      
      insertRequest.run({ ...r, createdAt: new Date(r.createdAt).toISOString() });
    }
    db.prepare("INSERT INTO meta (key, value) VALUES ('seeded', '1')").run();
  })();
}