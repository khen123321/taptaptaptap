import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { inspectSql } from "./sql-tokens.mjs";

export function plan(history, files) {
  const names = new Set();
  const migrations = files.map(({ name, sql }) => {
    const match = /^(\d{4})_[a-z0-9_]+\.sql$/.exec(name);
    if (!match || names.has(match[1])) throw Error("Invalid or duplicate migration: " + name);
    names.add(match[1]);
    // Transaction control belongs to the runner, not individual changes.
    inspectSql(sql);
    return { version: Number(match[1]), name, sql, checksum: createHash("sha256").update(sql).digest("hex") };
  }).sort((a, b) => a.version - b.version);
  migrations.forEach((m, i) => {
    if (m.version !== i + 1) throw Error("Migration sequence has a gap");
  });
  if (history.length > migrations.length) throw Error("Database history is ahead of files");
  history.forEach((h, i) => {
    const m = migrations[i];
    if (Number(h.version) !== m.version || h.name !== m.name || h.checksum !== m.checksum) {
      throw Error("Applied migration drift at version " + h.version);
    }
  });
  return migrations.slice(history.length);
}

export async function loadMigrations(directory = new URL("./migrations/", import.meta.url)) {
  const entries = await readdir(directory);
  return Promise.all(entries.filter(name => name.endsWith(".sql")).map(async name => ({
    name, sql: await readFile(new URL(name, directory), "utf8"),
  })));
}

// Generate a single psql transaction. Lock and validate history inside the same
// session as the changes. No connection or credential access occurs here.
export function deploymentSql(files) {
  const ordered = plan([], files);
  const quote = value => "'" + value.replaceAll("'", "''") + "'";
  const expected = ordered.map(m => `(${m.version}, ${quote(m.name)}, ${quote(m.checksum)})`).join(",");
  return `\\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '5min';
SELECT pg_advisory_xact_lock(7349138201);
CREATE SCHEMA IF NOT EXISTS ttt_migrations;
REVOKE ALL ON SCHEMA ttt_migrations FROM PUBLIC;
CREATE TABLE IF NOT EXISTS ttt_migrations.history (
  version integer PRIMARY KEY, name text NOT NULL UNIQUE,
  checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON ttt_migrations.history FROM PUBLIC;
CREATE TEMP TABLE expected_migrations(version integer PRIMARY KEY, name text, checksum text) ON COMMIT DROP;
${expected ? "INSERT INTO expected_migrations VALUES " + expected + ";" : ""}
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM ttt_migrations.history h LEFT JOIN expected_migrations e USING(version)
    WHERE e.version IS NULL OR h.name <> e.name OR h.checksum <> e.checksum)
    OR EXISTS (SELECT 1 FROM ttt_migrations.history h JOIN expected_migrations e ON e.version < h.version
      LEFT JOIN ttt_migrations.history p ON p.version=e.version WHERE p.version IS NULL)
  THEN RAISE EXCEPTION 'Migration history drift'; END IF;
END $$;
${ordered.map(m => `SELECT NOT EXISTS(SELECT 1 FROM ttt_migrations.history WHERE version=${m.version}) AS pending \\gset
\\if :pending
${m.sql}
INSERT INTO ttt_migrations.history(version,name,checksum) VALUES (${m.version},${quote(m.name)},${quote(m.checksum)});
\\endif`).join("\n")}
COMMIT;
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (!["plan", "render"].includes(process.argv[2])) throw Error("Only offline plan or render is supported");
  const files = await loadMigrations();
  if (process.argv[2] === "render") console.log(deploymentSql(files));
  else console.log(JSON.stringify(plan([], files).map(({ version, name, checksum }) => ({ version, name, checksum })), null, 2));
}
