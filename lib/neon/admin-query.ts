import "server-only";
import type { QueryResultRow } from "pg";
import { getNeonAdminAccess } from "./identity";
import { withVerifiedSubject } from "./verified-db";

export async function neonAdminQuery<T extends QueryResultRow>(
  sql: string, values: unknown[] = [],
) {
  const access = await getNeonAdminAccess();
  if (access.status !== "admin") throw new Error("Admin authorization required.");
  return withVerifiedSubject(access.session.userId, query => query<T>(sql, values));
}

// Only reviewed routines and argument names may be passed to the database.
const routines = {
  record_quick_physical_sale: ["p_product_id","p_package_type","p_custom_quantity","p_custom_amount","p_payment_method","p_reference_number","p_notes","p_actor_profile_id","p_idempotency_key","p_sale_status","p_completed_at","p_sale_expenses","p_sale_items"],
  complete_pending_quick_sale: ["p_sale_id","p_actor_profile_id","p_idempotency_key","p_completed_at"],
  cancel_quick_sale: ["p_sale_id","p_reason","p_actor_profile_id","p_idempotency_key"],
  soft_delete_quick_sale: ["p_sale_id","p_reason","p_actor_profile_id","p_idempotency_key"],
  update_quick_sale: ["p_sale_id","p_product_id","p_package_type","p_custom_quantity","p_custom_amount","p_payment_method","p_reference_number","p_notes","p_actor_profile_id","p_idempotency_key","p_completed_at","p_sale_expenses","p_sale_items"],
  adjust_product_inventory: ["p_product_id","p_quantity_change","p_movement_type","p_reason","p_notes","p_actor_profile_id","p_idempotency_key","p_unit_cost","p_supplier","p_freight_cost","p_received_at","p_update_unit_cost"],
} as const;

const argumentTypes: Record<string, string> = {
  p_product_id: "uuid", p_sale_id: "uuid", p_actor_profile_id: "uuid",
  p_custom_quantity: "integer", p_quantity_change: "integer",
  p_custom_amount: "numeric", p_unit_cost: "numeric", p_freight_cost: "numeric",
  p_completed_at: "timestamptz", p_received_at: "date", p_update_unit_cost: "boolean",
  p_sale_expenses: "jsonb", p_sale_items: "jsonb",
};

export function createNeonAdminRpc() {
  return {
    async rpc(name: keyof typeof routines | "reset_all_sales_data", args: Record<string, unknown>) {
      const access = await getNeonAdminAccess();
      if (access.status !== "admin") return { data: null, error: { message: "Admin access required." } };
      if (name === "reset_all_sales_data") return { data: null, error: { message: "Sales reset is not enabled for Neon." } };
      const fields = routines[name];
      const values = fields.map(key => key === "p_actor_profile_id" ? access.session.profileId :
        key === "p_sale_expenses" || key === "p_sale_items" ? JSON.stringify(args[key] ?? []) : args[key] ?? null);
      try {
        const rows = await withVerifiedSubject(access.session.userId, query => query<{ result: unknown }>(
          `select to_jsonb(public.${name}(${fields.map((key, i) => `${key} => $${i + 1}::${argumentTypes[key] ?? "text"}`).join(",")})) as result`, values));
        return { data: rows[0]?.result, error: null };
      } catch (error) {
        const e = error as { message?: string; code?: string; detail?: string; hint?: string };
        return { data: null, error: { message: e.message ?? "Database operation failed.", code: e.code, details: e.detail, hint: e.hint } };
      }
    },
  };
}
