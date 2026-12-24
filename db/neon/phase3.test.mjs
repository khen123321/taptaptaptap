import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inspectSql } from "./sql-tokens.mjs";
import { inventory } from "./review-inventory.mjs";
import { authDependencies } from "./review-dependencies.mjs";

test("unsupported schema changes cannot disappear from inventory", () => {
  assert.deepEqual(inventory(inspectSql("CREATE FUNCTION public.extra() RETURNS int AS $$ SELECT 1 $$ LANGUAGE sql;")), ["function public.extra()"]);
  for (const sql of [
    "DROP TABLE public.products;",
    "ALTER TABLE public.products RENAME TO changed;"
  ]) assert.throws(() => inventory(inspectSql(sql)), /unsupported|unknown/i);
});

test("provider references require structural review", () => {
  assert.equal(authDependencies('CREATE TABLE public.x(id uuid REFERENCES "AuTh"."UsErS"(id));').length, 1);
  assert.equal(authDependencies("/* REFERENCES auth.users */ SELECT 'auth.users';").length, 0);
});

test("candidate matches independently reviewed signatures", async () => {
  const read = p => readFile(new URL(p, import.meta.url), "utf8");
  const sql = await read("./review/0001_baseline.candidate.sql");
  const expected = JSON.parse(await read("./review/reviewed-signatures.json"));
  const objects = inventory(inspectSql(sql)).filter(x => !["function auth.uid()", "function auth.role()"].includes(x));
  assert.deepEqual(objects, expected);
  assert.match(sql, /inventory_request_fingerprint/);
});
