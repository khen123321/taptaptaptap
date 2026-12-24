// Review-only transformations. Exact anchors fail closed if legacy SQL changes.
function replaceOnce(s, from, to) {
  if (s.split(from).length !== 2) throw Error("Unexpected transformation anchor: " + from);
  return s.replace(from, to);
}

export function transform(sql, tokens) {
  if (tokens[0] !== "create" || tokens[1] !== "or" || tokens[2] !== "replace" || tokens[3] !== "function") {
    return { sql, changes: [] };
  }
  const name = tokens[6];
  const changes = [];
  if (name === "adjust_product_inventory") {
    sql = replaceOnce(sql, "  v_movement public.inventory_movements%rowtype;", `  v_movement public.inventory_movements%rowtype;
  v_key text := nullif(btrim(p_idempotency_key), '');
  v_request jsonb;`);
    const start = sql.indexOf("  if p_idempotency_key is not null then");
    const end = sql.indexOf("  select *\n  into v_actor", start);
    if (start < 0 || end < 0) throw Error("Missing inventory retry anchor");
    sql = sql.slice(0, start) + sql.slice(end);
    const anchor = "  if p_quantity_change = 0 then";
    const replay = `  if v_key is not null then
    select * into v_movement from public.inventory_movements where idempotency_key = v_key;
    if found then
      if v_movement.inventory_request_fingerprint is distinct from v_request then
        raise exception 'Idempotency key was already used for a different inventory adjustment.';
      end if;
      return v_movement;
    end if;
  end if;`;
    sql = replaceOnce(sql, anchor, `  v_request := jsonb_build_object(
    'actor', p_actor_profile_id, 'product', p_product_id, 'quantity', p_quantity_change,
    'type', p_movement_type, 'unitCost', p_unit_cost, 'supplier', nullif(btrim(p_supplier), ''),
    'freight', p_freight_cost, 'receivedAt', p_received_at, 'updateCost', coalesce(p_update_unit_cost, false),
    'reason', nullif(btrim(p_reason), ''), 'notes', nullif(btrim(p_notes), ''));
  if v_key is not null then
    perform pg_advisory_xact_lock(hashtextextended('inventory:' || v_key, 0));
  end if;
` + replay + "\n\n" + anchor);
    sql = replaceOnce(sql, "      idempotency_key\n    )", "      idempotency_key, inventory_request_fingerprint\n    )");
    sql = replaceOnce(sql, "      nullif(btrim(coalesce(p_idempotency_key, '')), '')\n    )", "      v_key, v_request\n    )");
    const catchStart = sql.indexOf("    when unique_violation then");
    const catchEnd = sql.indexOf("\n  end;\nend;", catchStart);
    if (catchStart < 0 || catchEnd < 0) throw Error("Missing inventory exception anchor");
    sql = sql.slice(0, catchStart) + "    when unique_violation then\n      if v_key is null then raise; end if;\n" +
      replay + "\n      raise;" + sql.slice(catchEnd);
    changes.push("Authenticate before normalized request replay; serialize key, compare full original request in both paths");
  }
  if (/\bp_actor_profile_id\s+uuid\b/i.test(sql)) {
    sql = replaceOnce(sql, "\nbegin\n", `
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
`);
    changes.push("Require verified identity matching the admin profile; unconfigured identity denies");
  }
  if (["complete_pending_quick_sale", "cancel_quick_sale", "commit_sale_inventory", "restore_sale_inventory"].includes(name)) {
    const lock = "select * into v_sale from public.sales where id = p_sale_id for update;";
    if (sql.includes(lock)) {
      sql = replaceOnce(sql, lock, lock + "\n  if v_sale.deleted_at is not null then raise exception 'Deleted sale cannot be changed.'; end if;");
      changes.push("Reject deleted sales under row lock before side effects");
    } else if (["commit_sale_inventory", "restore_sale_inventory"].includes(name)) {
      throw Error("Missing sale lock: " + name);
    }
  }
  if (name === "lock_products_for_sale_items") {
    sql = replaceOnce(sql, "nullif(value ->> 'productId', '')::uuid", "nullif(coalesce(value ->> 'productId', value ->> 'product_id'), '')::uuid");
    sql = replaceOnce(sql, "where nullif(value ->> 'productId', '') is not null", "where nullif(coalesce(value ->> 'productId', value ->> 'product_id'), '') is not null");
    changes.push("Lock both supported product ID spellings");
  }
  if (name === "record_quick_physical_sale" && /p_sale_items\s+jsonb/i.test(sql)) {
    sql = replaceOnce(sql, "  v_payment_status text;", "  v_payment_status text;\n  v_request jsonb;\n  v_items jsonb;");
    const start = sql.indexOf("  if p_idempotency_key is not null then");
    const end = sql.indexOf("  if v_payment_method in ('gcash', 'bank_transfer') and v_normalized_reference is not null then", start);
    if (start < 0 || end < 0) throw Error("Missing record retry anchors");
    sql = sql.slice(0, start) + sql.slice(end);
    const anchor = "  v_completed_at := case when v_sale_status = 'completed' then coalesce(p_completed_at, now()) else null end;";
    sql = replaceOnce(sql, anchor, `
  if p_sale_items is not null and jsonb_typeof(p_sale_items) <> 'array' then
    raise exception 'Sale items must be an array.';
  end if;
  select coalesce(jsonb_agg(
    (value - 'product_id' - 'productId') ||
    jsonb_build_object('productId', coalesce(value ->> 'productId', value ->> 'product_id'))
    order by ord
  ), '[]'::jsonb) into v_items
  from jsonb_array_elements(coalesce(p_sale_items, '[]'::jsonb)) with ordinality as item(value, ord);
  if jsonb_array_length(v_items) = 0 then
    v_items := jsonb_build_array(jsonb_build_object('productId', p_product_id,
      'packageType', p_package_type, 'quantity', p_custom_quantity, 'customAmount', p_custom_amount));
  end if;
  v_request := jsonb_build_object('actor', p_actor_profile_id, 'items', v_items,
    'status', v_sale_status, 'payment', v_payment_method,
    'reference', case when v_payment_method in ('gcash', 'bank_transfer') then public.normalize_payment_reference(p_reference_number) else null end,
    'notes', nullif(btrim(coalesce(p_notes, '')), ''), 'completedAt', extract(epoch from p_completed_at),
    'expenses', coalesce(p_sale_expenses, '[]'::jsonb));
  if nullif(btrim(p_idempotency_key), '') is not null then
    perform pg_advisory_xact_lock(hashtextextended(btrim(p_idempotency_key), 0));
    select * into v_existing_sale from public.sales where idempotency_key = btrim(p_idempotency_key);
    if found then
      if v_existing_sale.request_fingerprint is distinct from v_request then
        raise exception 'Idempotency key was already used for a different sale.';
      end if;
      return public.sale_result_json(v_existing_sale.id);
    end if;
  end if;
` + anchor);
    sql = replaceOnce(sql, "  returning * into v_sale;", "  returning * into v_sale;\n  update public.sales set request_fingerprint = v_request where id = v_sale.id;");
    changes.push("Compare original normalized request under key lock before pricing; persist request for replay");
  }
  return { sql, changes };
}
