// Offline reconciliation only. Supply an independently obtained history JSON
// file; this script never connects to a database or generates deployment SQL.
import { readFile } from "node:fs/promises";
import { plan, loadMigrations } from "./runner.mjs";

const path = process.argv[2];
if (!path) throw Error("Pass a reviewed history JSON file; no database access is supported.");
const history = JSON.parse(await readFile(path, "utf8"));
const baseline = JSON.parse(await readFile(new URL("./applied-baseline.json", import.meta.url), "utf8"));
if (!Array.isArray(history) || history.length < 1 ||
    Number(history[0].version) !== baseline.version ||
    history[0].name !== baseline.logicalName ||
    history[0].checksum !== baseline.reviewCandidateSha256) {
  throw Error("Reported baseline differs from the local review fingerprint; manual reconciliation required.");
}
// Future files are not executable until the exact applied baseline artifact
// has been separately approved. Do not synthesize or overwrite history.
const files = await loadMigrations();
if (files.length) throw Error("Future migrations require an approved baseline-aware runner.");
plan(history.slice(0, 1), [{ name: baseline.logicalName,
  sql: await readFile(new URL("./review/0001_baseline.candidate.sql", import.meta.url), "utf8") }]);
if (history.length !== 1) throw Error("Unexpected additional migration history.");
console.log("Local baseline fingerprint matches supplied history; no SQL executed.");
