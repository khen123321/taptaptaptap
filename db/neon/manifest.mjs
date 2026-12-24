// Candidate inventory only: legacy SQL is not an executable Neon baseline.
export const tables = [
  "profiles", "products", "analytics_events", "inventory_movements",
  "inventory_receipts", "sales", "sale_items", "payments", "sale_expenses",
  "sale_locations", "public_map_locations",
];

export const routines = [
  "set_updated_at", "is_admin", "adjust_product_inventory",
  "record_quick_physical_sale", "complete_pending_quick_sale",
  "cancel_quick_sale", "update_quick_sale", "soft_delete_quick_sale",
  "quick_sale_items_snapshot", "lock_products_for_sale_items",
  "commit_sale_inventory", "restore_sale_inventory", "sale_result_json",
  "reset_all_sales_data", "get_public_sale_city_markers",
  "normalize_payment_reference", "replace_sale_expenses",
];

export const blockers = [
  "Map auth.users and auth.uid() to the chosen identity model without changing profile IDs",
  "Replace Supabase roles and storage policies with reviewed least-privilege grants",
  "Reconcile live schema, function overloads and migration history before approval",
  "Preserve object URLs or migrate product-images separately",
];
