// Future opt-in only. No connection strings, existing clusters or remote hosts.
import { mkdtemp, rm, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { deploymentSql } from "../../runner.mjs";
import { race } from "./concurrency.mjs";
import { upgrade } from "./upgrade.mjs";

if (process.argv.slice(2).join(" ") !== "--disposable-local-pg18")
  throw Error("Explicit disposable-local opt-in required; no database was started.");
const exec = promisify(execFile);
// No inherited PG*, credentials, service files, or connection configuration.
const root = await mkdtemp(join(tmpdir(), "ttt-pg18-"));
const data = join(root, "data");
const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
  TEMP: root, TMP: root, HOME: root, USERPROFILE: root };
const run = (bin, args) => exec(bin, args, { env, cwd: root, maxBuffer: 8e6 });
// On Windows the postmaster can inherit execFile's pipes and keep them open.
const control = args => new Promise((resolve, reject) => {
  const child = spawn("pg_ctl", args, { env, cwd: root, stdio: "ignore" });
  child.on("error", reject);
  child.on("close", code => code === 0 ? resolve() : reject(Error("pg_ctl failed: " + code)));
});
const sqlFile = async (name, content) => {
  const path = join(root, name);
  await writeFile(path, content);
  return path;
};
let started = false;
try {
  const version = await run("postgres", ["--version"]);
  if (!/PostgreSQL\) 18\./.test(version.stdout)) throw Error("PostgreSQL 18 required");
  await run("initdb", ["-D", data, "-A", "trust", "-U", "ttt_owner"]);
  // Loopback only; use a dedicated randomly selected free port.
  const { createServer } = await import("node:net");
  const server = createServer();
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  await new Promise(r => server.close(r));
  await control(["-D", data, "-l", join(root, "postgres.log"), "-o",
    `-h 127.0.0.1 -p ${port}`, "-w", "start"]);
  started = true;
  const psql = path => run("psql", ["-X", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1",
    "-p", String(port), "-U", "ttt_owner", "-d", "postgres", "-f", path]);
  const read = path => readFile(new URL(path, import.meta.url), "utf8");
  const candidate = await read("../0001_baseline.candidate.sql");
  await psql(await sqlFile("baseline.psql", deploymentSql([{ name: "0001_baseline.sql", sql: candidate }])));
  await psql(await sqlFile("base.sql", await read("./base.sql")));
  await psql(await sqlFile("identity.sql", await read("./identity-fixture.sql")));
  for (const file of ["seed.sql", "create.sql", "price-change.sql", "replay.sql",
    "assert-sale.sql", "security.sql", "inventory-retry.sql", "deleted.sql"]) {
    await psql(await sqlFile(file, await read("./" + file)));
  }
  const args = ["-h", "127.0.0.1", "-p", String(port), "-U", "ttt_owner", "-d", "postgres"];
  const actor = "'00000000-0000-0000-0000-000000000001'";
  const subject = "SET LOCAL ROLE ttt_test_app; SET LOCAL ttt_test.subject = '00000000-0000-0000-0000-000000000011';";
  const product = "'00000000-0000-0000-0000-000000000004'";
  const results = await race(args, env, 902301, ["last-a", "last-b"].map(key =>
    `${subject} SELECT public.record_quick_physical_sale(p_product_id => ${product},
    p_package_type => 'buy_1',
    p_actor_profile_id => ${actor}, p_idempotency_key => '${key}');`));
  if (results.filter(r => r.code === 0).length !== 1 ||
      !results.some(r => /insufficient stock/i.test(r.errors))) throw Error("Last-unit race failed");
  const inventoryCall = `${subject} SELECT public.adjust_product_inventory(
    '00000000-0000-0000-0000-000000000003', 2, 'restock', 'race', null, ${actor},
    'concurrent-restock', 200, null, null, '2026-01-01', true);`;
  const inventoryRace = await race(args, env, 902303, [inventoryCall, inventoryCall]);
  if (inventoryRace.some(r => r.code !== 0)) throw Error("Inventory replay race failed");
  await psql(await sqlFile("inventory-race-assert.sql", `DO $$ BEGIN
    IF (SELECT count(*) FROM public.inventory_movements WHERE idempotency_key='concurrent-restock') <> 1
      THEN RAISE EXCEPTION 'Duplicate restock'; END IF;
  END $$;`));
  // Cancel and delete race on the same completed sale; either may reject
  // after deletion, but only one stock restoration may be recorded.
  const lookup = await run("psql", [...args, "-X", "-At", "-c", `SELECT id FROM public.sales WHERE idempotency_key='sale-test'`]);
  const id = lookup.stdout.trim();
  if (!/^[0-9a-f-]{36}$/.test(id)) throw Error("Missing fixture sale");
  const restores = await race(args, env, 902302, [
    `${subject} SELECT public.cancel_quick_sale('${id}', 'test', ${actor});`,
    `${subject} SELECT public.soft_delete_quick_sale('${id}', 'test', ${actor});`
  ]);
  if (!restores.some(r => r.code === 0)) throw Error("Restoration race failed");
  await psql(await sqlFile("restore-assert.sql", `DO $$ BEGIN
    IF (SELECT count(*) FROM public.inventory_movements WHERE related_sale_id =
      (SELECT id FROM public.sales WHERE idempotency_key='sale-test')
      AND movement_type IN ('sale_cancel_restore','sale_delete_restore')) <> 1
      THEN RAISE EXCEPTION 'Duplicate restoration'; END IF;
  END $$;`));
  // Separate new database in this freshly initialized cluster only.
  await run("createdb", [...args.slice(0, 6), "ttt_upgrade"]);
  const upgradeArgs = ["-h", "127.0.0.1", "-p", String(port), "-U", "ttt_owner", "-d", "ttt_upgrade"];
  await upgrade({ read, execute: async sql => {
    const path = await sqlFile("upgrade.psql", sql);
    await run("psql", ["-X", "-v", "ON_ERROR_STOP=1", ...upgradeArgs, "-f", path]);
  }, query: async sql => (await run("psql", ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", ...upgradeArgs, "-c", sql])).stdout.trim() });
  console.log("Base, identity, replay and inventory tests completed.");
} finally {
  if (started) await control(["-D", data, "-m", "fast", "-w", "stop"]);
  await rm(root, { recursive: true, force: true });
}
