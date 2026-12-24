import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = p => readFile(new URL(p, import.meta.url), "utf8");
test("inventory replay checks full request in both paths after identity", async () => {
  const sql = await read("./review/0001_baseline.candidate.sql");
  const body = sql.split("create or replace function public.adjust_product_inventory(")[1].split("$$;")[0];
  assert.equal((body.match(/inventory_request_fingerprint is distinct from v_request/g) ?? []).length, 2);
  assert.ok(body.indexOf("Verified admin identity required") < body.indexOf("inventory_request_fingerprint is distinct"));
  for (const field of ["actor", "product", "quantity", "type", "unitCost", "supplier", "freight", "receivedAt", "updateCost", "reason", "notes"])
    assert.ok(body.includes("'" + field + "'"));
  assert.match(body, /nullif\(btrim\(p_idempotency_key\), ''\)/);
  assert.match(body, /pg_advisory_xact_lock/);
});

test("existing update wrapper replaces omitted expenses and references", async () => {
  const source = await read("../../lib/sales.ts");
  const update = source.split("export async function updateQuickSale")[1].split("export async function")[0];
  assert.match(update, /p_sale_expenses: input.expenses \?\? \[\]/);
  assert.match(update, /p_reference_number: input.referenceNumber \?\? null/);
  const wrapper = (value) => ({ expenses: value.expenses ?? [], reference: value.referenceNumber ?? null });
  assert.deepEqual(wrapper({}), { expenses: [], reference: null });
  assert.deepEqual(wrapper({ expenses: null, referenceNumber: null }), { expenses: [], reference: null });
  assert.deepEqual(wrapper({ expenses: [], referenceNumber: "" }), { expenses: [], reference: "" });
});

test("proposed opt-in PATCH contract distinguishes omission and clearing", () => {
  const apply = (old, patch) => {
    const next = { ...old };
    if ("reference" in patch) next.reference = patch.reference === "" ? null : patch.reference;
    if ("expenses" in patch) {
      if (!Array.isArray(patch.expenses)) throw Error("Explicit expense array required");
      next.expenses = patch.expenses;
    }
    return next;
  };
  const old = { reference: "synthetic", expenses: [20] };
  assert.deepEqual(apply(old, { notes: "edit" }), old);
  assert.equal(apply(old, { reference: null }).reference, null);
  assert.equal(apply(old, { reference: "" }).reference, null);
  assert.deepEqual(apply(old, { expenses: [] }).expenses, []);
  assert.throws(() => apply(old, { expenses: null }));
});
