// Called only by the disposable harness with its fixed loopback psql wrapper.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { deploymentSql, plan } from "../../runner.mjs";

export async function upgrade({ read, execute, query }) {
  const v1 = await read("./v1.sql"), v2 = await read("./v2.sql"), fail = await read("./v2-fail.sql");
  const files = [{ name: "0001_fixture.sql", sql: v1 }, { name: "0002_additive.sql", sql: v2 }];
  await execute(deploymentSql(files.slice(0, 1)));
  const snapshot = () => query(`SELECT jsonb_build_object(
    'products',(SELECT jsonb_agg(to_jsonb(p) - 'optional_label' ORDER BY id) FROM upgrade_test.products p),
    'sales',(SELECT jsonb_agg(to_jsonb(s) ORDER BY id) FROM upgrade_test.sales s),
    'payments',(SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM upgrade_test.payments p),
    'ledger',(SELECT jsonb_agg(to_jsonb(l) ORDER BY id) FROM upgrade_test.ledger l))`);
  const before = await snapshot();
  await execute(deploymentSql(files));
  assert.equal(await snapshot(), before);
  await execute(deploymentSql(files)); // replay
  assert.equal(await snapshot(), before);
  const history = await query("SELECT version || ':' || checksum FROM ttt_migrations.history ORDER BY version");
  assert.throws(() => plan([{ version: 1, name: files[0].name, checksum: "changed" }], files), /drift/);
  let failed = false;
  try { await execute(deploymentSql([...files, { name: "0003_fail.sql", sql: fail }])); }
  catch { failed = true; }
  assert.ok(failed);
  assert.equal(await query("SELECT count(*) FROM information_schema.columns WHERE table_schema='upgrade_test' AND column_name='must_rollback'"), "0");
  assert.equal(await query("SELECT version || ':' || checksum FROM ttt_migrations.history ORDER BY version"), history);
  assert.equal(await snapshot(), before);
}
