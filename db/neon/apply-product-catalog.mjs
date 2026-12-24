// One-time operator tool. Never prints connection details or account identifiers.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import pg from "pg";

if (process.argv[2] !== "--approve-product-catalog") {
  console.error("Explicit approval required.");
  process.exit(1);
}
let client;
let committed = false;
try {
  const cli = process.env.NEON_CLI_PATH;
  if (!cli) throw Error("CLI missing");
  const { stdout } = await promisify(execFile)(process.execPath, [cli, "connection-string", "production",
    "--project-id", "small-lab-76191862", "--database-name", "neondb",
    "--role-name", "neondb_owner", "--ssl", "verify-full"], { windowsHide: true, timeout: 30000 });
  const url = new URL(stdout.trim());
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      url.hostname !== "ep-summer-union-birifh4i.c-5.ap-southeast-1.aws.neon.tech" ||
      (url.port && url.port !== "5432") || url.pathname !== "/neondb" ||
      decodeURIComponent(url.username) !== "neondb_owner" || !url.password) throw Error("Target mismatch");
  url.search = "";
  client = new pg.Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 15000 });
  await client.connect();
  await client.query("BEGIN");
  await client.query("SET LOCAL lock_timeout = '10s'");
  await client.query("SET LOCAL statement_timeout = '60s'");
  const { rows: [target] } = await client.query("select current_user as role, current_database() as db");
  if (target.role !== "neondb_owner" || target.db !== "neondb") throw Error("Target mismatch");
  await client.query("select pg_advisory_xact_lock(7349138201)");
  await client.query("lock table public.products in share row exclusive mode");
  const { rows: [state] } = await client.query(`select
    (select count(*)::int from public.products) as products,
    (select count(*)::int from public.profiles where role='admin') as admins,
    (select count(*)::int from public.public_map_locations) as map_rows,
    to_regclass('public.published_product_catalog') is not null as view_exists,
    to_regclass('ttt_migrations.history') is not null as history_exists`);
  if (state.products !== 0 || state.admins !== 2 || state.view_exists || !state.history_exists) throw Error("Unexpected database state");
  const { rows: history } = await client.query("select version, name from ttt_migrations.history order by version for update");
  if (history.length !== 3 || history.some((row, i) => Number(row.version) !== i + 1)) throw Error("Unexpected migration history");
  const root = new URL("./review/", import.meta.url);
  const permissions = await readFile(new URL("./migrations/0004_product_catalog_permissions.sql", import.meta.url), "utf8");
  const seed = await readFile(new URL("catalog-seed-review.sql", root), "utf8");
  // Both reviewed files are wrapped in a single transaction owned by this tool.
  const unwrap = sql => {
    if (!/^BEGIN;$/m.test(sql) || !/^COMMIT;$/m.test(sql)) throw Error("Invalid transaction wrapper");
    return sql.replace(/^BEGIN;\s*$/m, "").replace(/^COMMIT;\s*$/m, "");
  };
  await client.query(permissions);
  await client.query(unwrap(seed));
  const checksum = createHash("sha256").update(permissions).digest("hex");
  await client.query("insert into ttt_migrations.history(version,name,checksum) values ($1,$2,$3)",
    [4, "0004_product_catalog_permissions.sql", checksum]);
  const { rows: [after] } = await client.query(`select
    (select count(*)::int from public.products where status='published') as published,
    (select count(*)::int from public.profiles where role='admin') as admins,
    (select count(*)::int from public.public_map_locations) as map_rows,
    (select count(*)::int from public.products where current_stock <> 0) as nonzero_stock`);
  if (after.published !== 3 || after.admins !== state.admins || after.map_rows !== state.map_rows || after.nonzero_stock !== 0)
    throw Error("Verification failed");
  await client.query("COMMIT");
  committed = true;
  console.log(JSON.stringify({ applied: true, published: after.published, admins: after.admins,
    mapRowsPreserved: true, nonzeroStock: after.nonzero_stock,
    historyRecorded: true }));
} catch {
  if (client && !committed) await client.query("ROLLBACK").catch(() => {});
  console.error("Operation failed or outcome uncertain. Do not retry automatically; inspect database state privately.");
  process.exitCode = 1;
} finally {
  if (client) await client.end().catch(() => {});
}
