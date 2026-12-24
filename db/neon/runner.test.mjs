import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, deploymentSql, loadMigrations } from "./runner.mjs";
import { inspectSql } from "./sql-tokens.mjs";

const files = [
  { name: "0001_example.sql", sql: "CREATE TABLE example(id integer PRIMARY KEY);" },
  { name: "0002_optional.sql", sql: "ALTER TABLE example ADD COLUMN label text;" },
];

test("ordered immutable history and repeat execution", () => {
  const ordered = plan([], files);
  assert.deepEqual(ordered.map(m => m.version), [1, 2]);
  assert.equal(plan(ordered, files).length, 0);
  assert.equal(plan(ordered.slice(0, 1), files).length, 1);
  assert.throws(() => plan(ordered, [{ ...files[0], sql: "SELECT 1;" }, files[1]]), /drift/);
  assert.throws(() => plan([], [files[0], files[0]]), /duplicate/);
  assert.throws(() => plan([], [files[1]]), /gap/);
  assert.throws(() => plan([], [{ name: "0001_bad.sql", sql: "COMMIT;" }]), /Transaction/);
});

test("deployment uses transaction, lock and persistent history", () => {
  const sql = deploymentSql(files);
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /Migration history drift/);
  assert.match(sql, /BEGIN;/);
  assert.match(sql, /COMMIT;/);
  assert.match(sql, /\\if :pending/);
});

test("approved migrations continue after the reported baseline", async () => {
  const files = await loadMigrations();
  assert.deepEqual(files.map(file => file.name).sort(), [
    "0004_product_catalog_permissions.sql",
    "0005_admin_operations_permissions.sql",
  ]);
  for (const file of files) {
    assert.doesNotThrow(() => inspectSql(file.sql));
  }
});
