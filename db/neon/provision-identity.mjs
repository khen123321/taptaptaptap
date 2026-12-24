// Manual only. No connection string is stored, printed, or passed on argv.
import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { open, readFile, rename, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const endpoint = "ep-summer-union-birifh4i.c-5.ap-southeast-1.aws.neon.tech";
const path = resolve(".env.local");
const exec = promisify(execFile);
if (process.argv.slice(2).join(" ") !== "--approve-provision-identity") {
  console.error("Explicit operator approval required.");
  process.exit(1);
}
let lock, client, temp;
let saved = false;
try {
  lock = await open(path + ".identity-lock", "wx", 0o600);
  let original = "";
  try { original = await readFile(path, "utf8"); }
  catch (e) { if (e.code !== "ENOENT") throw e; }
  if (/^\s*(?:export\s+)?NEON_DB_IDENTITY_SECRET\s*=/m.test(original)) throw Error();
  // Capture CLI output privately. Require an already authenticated CLI.
  const cli = process.env.NEON_CLI_PATH;
  if (!cli) throw Error();
  const { stdout } = await exec(process.execPath, [cli, "connection-string", "production",
    "--project-id", "small-lab-76191862", "--database-name", "neondb",
    "--role-name", "neondb_owner", "--ssl", "verify-full"],
    { windowsHide: true, timeout: 30000, maxBuffer: 65536 });
  const url = new URL(stdout.trim());
  if (!["postgres:", "postgresql:"].includes(url.protocol) || url.hostname !== endpoint ||
      (url.port && url.port !== "5432") || url.pathname !== "/neondb" ||
      decodeURIComponent(url.username) !== "neondb_owner" || !url.password) throw Error();
  url.search = "";
  client = new pg.Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 10000 });
  await client.connect();
  await client.query("BEGIN");
  const { rows } = await client.query("select current_user as role, current_database() as db");
  if (rows[0]?.role !== "neondb_owner" || rows[0]?.db !== "neondb") throw Error();
  const secret = randomBytes(32).toString("hex");
  await client.query("insert into ttt_identity.signing_key(singleton, secret) values (true, $1)", [secret]);
  const current = await readFile(path, "utf8").catch(e => { if (e.code === "ENOENT") return ""; throw e; });
  if (current !== original) throw Error();
  temp = path + "." + randomBytes(12).toString("hex") + ".tmp";
  const file = await open(temp, "wx", 0o600);
  try {
    await file.writeFile(original + (original && !original.endsWith("\n") ? "\n" : "") +
      "NEON_DB_IDENTITY_SECRET=" + secret + "\n");
    await file.sync();
  } finally { await file.close(); }
  await rename(temp, path);
  temp = undefined;
  saved = true;
  await client.query("COMMIT");
  console.log("Identity provisioned without displaying credentials.");
} catch {
  if (client) await client.query("ROLLBACK").catch(() => {});
  console.error(saved
    ? "Outcome uncertain. Preserve local secret and reconcile privately; do not rerun."
    : "Provisioning refused or failed; no credential details displayed.");
  process.exitCode = 1;
} finally {
  if (client) await client.end().catch(() => {});
  if (temp) await unlink(temp).catch(() => {});
  if (lock) { await lock.close(); await unlink(path + ".identity-lock").catch(() => {}); }
}
