import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { plan } from "./runner.mjs";
import { inspectSql } from "./sql-tokens.mjs";
import { inventory } from "./review-inventory.mjs";

test("real candidate is valid as a logical migration without promotion", async () => {
  const sql = await readFile(new URL("./review/0001_baseline.candidate.sql", import.meta.url), "utf8");
  assert.equal(plan([], [{ name: "0001_baseline.sql", sql }]).length, 1);
});

test("inventory tracks replacements and drops, not comments", () => {
  const sql = `/* CREATE TABLE public.fake(); */
    CREATE TABLE public.real(id int);
    CREATE OR REPLACE FUNCTION public.f(p_id uuid) RETURNS void AS $x$ BEGIN END; $x$ LANGUAGE plpgsql;
    DROP FUNCTION public.f(uuid);
    CREATE OR REPLACE FUNCTION public.f(p_id text) RETURNS void AS $$ BEGIN END; $$ LANGUAGE plpgsql;`;
  assert.deepEqual(inventory(inspectSql(sql)), ["function public.f(text)", "table public.real"]);
});

test("review candidate contains only final expected objects and denies runtime access", async () => {
  const sql = await readFile(new URL("./review/0001_baseline.candidate.sql", import.meta.url), "utf8");
  const objects = inventory(inspectSql(sql).filter(({ tokens: t }) => !(t[0] === "create" && t[1] === "function")));
  assert.equal(objects.filter(x => x.startsWith("table ")).length, 11);
  assert.equal(objects.filter(x => x.startsWith("function ")).length, 17);
  assert.match(sql, /REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC/);
  assert.match(sql, /request_fingerprint is distinct from v_request/);
});
test("SQL lexical boundaries", () => {
  assert.doesNotThrow(() => inspectSql("/* outer /* inner */ end */ CREATE FUNCTION f() RETURNS void AS $body$ BEGIN RAISE NOTICE 'COMMIT;'; END; $body$ LANGUAGE plpgsql; -- END\nSELECT 'BEGIN;';"));
  for (const sql of ["COMMIT WORK;", "BEGIN TRANSACTION;", "SELECT 1; ROLLBACK;", "SELECT 1; \\echo unsafe", "SELECT 1", "/* open", "SELECT $$open"]) {
    assert.throws(() => inspectSql(sql), undefined, sql);
  }
});

test("provider identifiers are case insensitive outside strings and comments", () => {
  const [s] = inspectSql("/* storage.fake */ SELECT StOrAgE.objects, 'auth.users';");
  assert.ok(s.tokens.includes("storage"));
  assert.equal(s.tokens.includes("auth"), false);
  assert.throws(() => inspectSql("SELECT 1; COMMIT WORK;"));
  assert.throws(() => inspectSql("SELECT 1; BEGIN TRANSACTION;"));
  assert.throws(() => inspectSql("SELECT 1; \\gexec"));
});
