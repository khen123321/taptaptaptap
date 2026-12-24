-- REVIEW ONLY. Not approved for execution. Fresh empty database only.
-- No runtime identity or role grants are provisioned.
CREATE SCHEMA auth;
REVOKE ALL ON SCHEMA auth FROM PUBLIC;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'unconfigured'::text $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA auth FROM PUBLIC;

-- Source: 202608110001_profiles.sql
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null,
  email text,
  role text not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_role_check check (role in ('admin', 'customer'))
);
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();
create index if not exists profiles_user_id_idx on public.profiles(user_id);
create index if not exists profiles_role_idx on public.profiles(role);
alter table public.profiles enable row level security;
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

-- Source: 202608110002_products.sql
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  short_description text,
  description text,
  product_type text not null default 'standard',
  category text,
  price_single numeric(10,2) not null default 0,
  price_bundle numeric(10,2),
  bundle_savings numeric(10,2),
  card_image_url text,
  detail_image_url text,
  mockup_image_url text,
  included_features jsonb not null default '[]'::jsonb,
  cta_label text,
  cta_href text,
  status text not null default 'draft',
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_product_type_check check (product_type in ('standard', 'custom')),
  constraint products_status_check check (status in ('draft', 'published', 'archived')),
  constraint products_price_single_check check (price_single >= 0),
  constraint products_price_bundle_check check (price_bundle is null or price_bundle >= 0),
  constraint products_bundle_savings_check check (bundle_savings is null or bundle_savings >= 0)
);
drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();
create index if not exists products_slug_idx on public.products(slug);
create index if not exists products_status_idx on public.products(status);
create index if not exists products_display_order_idx on public.products(display_order);
create index if not exists products_updated_at_idx on public.products(updated_at);
alter table public.products enable row level security;

-- Source: 202608120003_analytics.sql
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  event_name text not null,
  page_path text,
  product_id uuid references public.products(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  referrer text,
  created_at timestamptz not null default now(),
  constraint analytics_events_event_name_check check (
    event_name in (
      'page_view',
      'product_view',
      'product_details_open',
      'customizer_open',
      'customizer_upload',
      'customizer_request',
      'contact_click',
      'facebook_click',
      'email_click',
      'shop_click'
    )
  ),
  constraint analytics_events_session_id_length_check check (char_length(session_id) between 8 and 128),
  constraint analytics_events_page_path_length_check check (page_path is null or char_length(page_path) <= 512),
  constraint analytics_events_referrer_length_check check (referrer is null or char_length(referrer) <= 512)
);
create index if not exists analytics_events_created_at_idx on public.analytics_events(created_at);
create index if not exists analytics_events_event_name_idx on public.analytics_events(event_name);
create index if not exists analytics_events_session_id_idx on public.analytics_events(session_id);
create index if not exists analytics_events_product_id_idx on public.analytics_events(product_id);
create index if not exists analytics_events_page_path_idx on public.analytics_events(page_path);
create index if not exists analytics_events_range_event_idx on public.analytics_events(created_at, event_name);
alter table public.analytics_events enable row level security;

-- Source: 202608170001_reseller_analytics_events.sql
alter table public.analytics_events
drop constraint if exists analytics_events_event_name_check;
alter table public.analytics_events
add constraint analytics_events_event_name_check check (
  event_name in (
    'page_view',
    'product_view',
    'product_details_open',
    'customizer_open',
    'customizer_upload',
    'customizer_request',
    'contact_click',
    'facebook_click',
    'email_click',
    'shop_click',
    'reseller_modal_open',
    'reseller_email_click',
    'reseller_facebook_click'
  )
);

-- Source: 202608210001_product_inventory_fields.sql
alter table public.products
add column if not exists sku text,
add column if not exists current_stock integer not null default 0,
add column if not exists current_unit_cost numeric(10,2) not null default 0,
add column if not exists low_stock_threshold integer not null default 5,
add column if not exists track_inventory boolean not null default true,
add column if not exists default_online_price numeric(10,2),
add column if not exists default_physical_price numeric(10,2);
alter table public.products
drop constraint if exists products_current_stock_check,
add constraint products_current_stock_check check (current_stock >= 0);
alter table public.products
drop constraint if exists products_current_unit_cost_check,
add constraint products_current_unit_cost_check check (current_unit_cost >= 0);
alter table public.products
drop constraint if exists products_low_stock_threshold_check,
add constraint products_low_stock_threshold_check check (low_stock_threshold >= 0);
alter table public.products
drop constraint if exists products_default_online_price_check,
add constraint products_default_online_price_check check (default_online_price is null or default_online_price >= 0);
alter table public.products
drop constraint if exists products_default_physical_price_check,
add constraint products_default_physical_price_check check (default_physical_price is null or default_physical_price >= 0);
alter table public.products
drop constraint if exists products_sku_not_blank_check,
add constraint products_sku_not_blank_check check (sku is null or btrim(sku) <> '');
create unique index if not exists products_sku_unique_idx
on public.products (lower(btrim(sku)))
where sku is not null;
create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  movement_type text not null,
  quantity_change integer not null,
  previous_quantity integer not null,
  new_quantity integer not null,
  reason text,
  notes text,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  related_sale_id uuid,
  reference_id text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  constraint inventory_movements_quantity_change_check check (quantity_change <> 0),
  constraint inventory_movements_previous_quantity_check check (previous_quantity >= 0),
  constraint inventory_movements_new_quantity_check check (new_quantity >= 0),
  constraint inventory_movements_type_check check (
    movement_type in (
      'initial_stock',
      'restock',
      'manual_adjustment',
      'damage',
      'lost',
      'promotional_giveaway',
      'sample_unit',
      'inventory_correction',
      'returned_item',
      'other',
      'sale_commit',
      'sale_cancel_restore',
      'refund_restore'
    )
  )
);
create index if not exists inventory_movements_product_id_idx
on public.inventory_movements(product_id);
create index if not exists inventory_movements_actor_profile_id_idx
on public.inventory_movements(actor_profile_id);
create index if not exists inventory_movements_created_at_idx
on public.inventory_movements(created_at desc);
create index if not exists inventory_movements_movement_type_idx
on public.inventory_movements(movement_type);
create unique index if not exists inventory_movements_idempotency_key_idx
on public.inventory_movements(idempotency_key)
where idempotency_key is not null;
create table if not exists public.inventory_receipts (
  id uuid primary key default gen_random_uuid(),
  movement_id uuid not null unique references public.inventory_movements(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity_received integer not null,
  unit_cost numeric(10,2) not null,
  supplier text,
  freight_cost numeric(10,2),
  received_at date not null default current_date,
  notes text,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint inventory_receipts_quantity_received_check check (quantity_received > 0),
  constraint inventory_receipts_unit_cost_check check (unit_cost >= 0),
  constraint inventory_receipts_freight_cost_check check (freight_cost is null or freight_cost >= 0)
);
create index if not exists inventory_receipts_product_id_idx
on public.inventory_receipts(product_id);
create index if not exists inventory_receipts_received_at_idx
on public.inventory_receipts(received_at desc);
alter table public.inventory_movements enable row level security;
alter table public.inventory_receipts enable row level security;
create or replace function public.adjust_product_inventory(
  p_product_id uuid,
  p_quantity_change integer,
  p_movement_type text,
  p_reason text default null,
  p_notes text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null,
  p_unit_cost numeric default null,
  p_supplier text default null,
  p_freight_cost numeric default null,
  p_received_at date default null,
  p_update_unit_cost boolean default false
)
returns public.inventory_movements
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_product public.products%rowtype;
  v_previous integer;
  v_new integer;
  v_movement public.inventory_movements%rowtype;
  v_key text := nullif(btrim(p_idempotency_key), '');
  v_request jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id
    and role = 'admin';

  if not found then
    raise exception 'Inventory adjustment requires an admin profile.';
  end if;

  if auth.role() <> 'service_role' and v_actor.user_id <> auth.uid() then
    raise exception 'Inventory adjustment actor does not match the authenticated user.';
  end if;

  v_request := jsonb_build_object(
    'actor', p_actor_profile_id, 'product', p_product_id, 'quantity', p_quantity_change,
    'type', p_movement_type, 'unitCost', p_unit_cost, 'supplier', nullif(btrim(p_supplier), ''),
    'freight', p_freight_cost, 'receivedAt', p_received_at, 'updateCost', coalesce(p_update_unit_cost, false),
    'reason', nullif(btrim(p_reason), ''), 'notes', nullif(btrim(p_notes), ''));
  if v_key is not null then
    perform pg_advisory_xact_lock(hashtextextended('inventory:' || v_key, 0));
  end if;
  if v_key is not null then
    select * into v_movement from public.inventory_movements where idempotency_key = v_key;
    if found then
      if v_movement.inventory_request_fingerprint is distinct from v_request then
        raise exception 'Idempotency key was already used for a different inventory adjustment.';
      end if;
      return v_movement;
    end if;
  end if;

  if p_quantity_change = 0 then
    raise exception 'Quantity change must not be zero.';
  end if;

  if p_movement_type not in (
    'initial_stock',
    'restock',
    'manual_adjustment',
    'damage',
    'lost',
    'promotional_giveaway',
    'sample_unit',
    'inventory_correction',
    'returned_item',
    'other',
    'sale_commit',
    'sale_cancel_restore',
    'refund_restore'
  ) then
    raise exception 'Invalid inventory movement type.';
  end if;

  if p_movement_type in ('initial_stock', 'restock', 'returned_item') and p_quantity_change < 0 then
    raise exception 'This movement type must add stock.';
  end if;

  if p_movement_type in ('damage', 'lost', 'promotional_giveaway', 'sample_unit') and p_quantity_change > 0 then
    raise exception 'This movement type must remove stock.';
  end if;

  if p_unit_cost is not null and p_unit_cost < 0 then
    raise exception 'Unit cost cannot be negative.';
  end if;

  if p_freight_cost is not null and p_freight_cost < 0 then
    raise exception 'Freight cost cannot be negative.';
  end if;

  begin
    select *
    into v_product
    from public.products
    where id = p_product_id
    for update;

    if not found then
      raise exception 'Product not found.';
    end if;

    if not v_product.track_inventory then
      raise exception 'Inventory tracking is disabled for this product.';
    end if;

    v_previous := v_product.current_stock;
    v_new := v_previous + p_quantity_change;

    if v_new < 0 then
      raise exception 'Insufficient stock for this inventory adjustment.';
    end if;

    update public.products
    set
      current_stock = v_new,
      current_unit_cost = case
        when p_update_unit_cost and p_unit_cost is not null then p_unit_cost
        else current_unit_cost
      end
    where id = p_product_id;

    insert into public.inventory_movements (
      product_id,
      movement_type,
      quantity_change,
      previous_quantity,
      new_quantity,
      reason,
      notes,
      actor_profile_id,
      idempotency_key, inventory_request_fingerprint
    )
    values (
      p_product_id,
      p_movement_type,
      p_quantity_change,
      v_previous,
      v_new,
      nullif(btrim(coalesce(p_reason, '')), ''),
      nullif(btrim(coalesce(p_notes, '')), ''),
      p_actor_profile_id,
      v_key, v_request
    )
    returning * into v_movement;

    if p_movement_type in ('initial_stock', 'restock') then
      if p_unit_cost is null then
        raise exception 'Unit cost is required for restocking.';
      end if;

      insert into public.inventory_receipts (
        movement_id,
        product_id,
        quantity_received,
        unit_cost,
        supplier,
        freight_cost,
        received_at,
        notes,
        actor_profile_id
      )
      values (
        v_movement.id,
        p_product_id,
        p_quantity_change,
        p_unit_cost,
        nullif(btrim(coalesce(p_supplier, '')), ''),
        p_freight_cost,
        coalesce(p_received_at, current_date),
        nullif(btrim(coalesce(p_notes, '')), ''),
        p_actor_profile_id
      );
    end if;

    return v_movement;
  exception
    when unique_violation then
      if v_key is null then raise; end if;
  if v_key is not null then
    select * into v_movement from public.inventory_movements where idempotency_key = v_key;
    if found then
      if v_movement.inventory_request_fingerprint is distinct from v_request then
        raise exception 'Idempotency key was already used for a different inventory adjustment.';
      end if;
      return v_movement;
    end if;
  end if;
      raise;
  end;
end;
$$;

-- Source: 202608300001_quick_physical_sales.sql
create sequence if not exists public.sales_sale_number_seq;
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  sale_number text not null default ('TTT-' || lpad(nextval('public.sales_sale_number_seq')::text, 6, '0')),
  channel text not null default 'physical',
  handled_by_profile_id uuid references public.profiles(id) on delete set null,
  status text not null default 'completed',
  package_type text not null,
  gross_product_amount numeric(10,2) not null default 0,
  discount_total numeric(10,2) not null default 0,
  total_amount numeric(10,2) not null default 0,
  notes text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by_profile_id uuid references public.profiles(id) on delete set null,
  cancellation_reason text,
  constraint sales_sale_number_unique unique (sale_number),
  constraint sales_channel_check check (channel in ('physical')),
  constraint sales_status_check check (status in ('completed', 'cancelled')),
  constraint sales_package_type_check check (package_type in ('buy_1', 'buy_2', 'custom')),
  constraint sales_amounts_check check (
    gross_product_amount >= 0
    and discount_total >= 0
    and total_amount >= 0
  )
);
drop trigger if exists sales_set_updated_at on public.sales;
create trigger sales_set_updated_at
before update on public.sales
for each row execute function public.set_updated_at();
create unique index if not exists sales_idempotency_key_idx
on public.sales(idempotency_key)
where idempotency_key is not null;
create index if not exists sales_created_at_idx
on public.sales(created_at desc);
create index if not exists sales_status_idx
on public.sales(status);
create index if not exists sales_handled_by_profile_id_idx
on public.sales(handled_by_profile_id);
create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name_snapshot text not null,
  sku_snapshot text,
  package_label text not null,
  quantity integer not null,
  unit_regular_price numeric(10,2) not null,
  gross_amount numeric(10,2) not null,
  discount_amount numeric(10,2) not null default 0,
  final_amount numeric(10,2) not null,
  unit_cost_snapshot numeric(10,2) not null default 0,
  created_at timestamptz not null default now(),
  constraint sale_items_quantity_check check (quantity > 0),
  constraint sale_items_money_check check (
    unit_regular_price >= 0
    and gross_amount >= 0
    and discount_amount >= 0
    and final_amount >= 0
    and unit_cost_snapshot >= 0
  )
);
create index if not exists sale_items_sale_id_idx
on public.sale_items(sale_id);
create index if not exists sale_items_product_id_idx
on public.sale_items(product_id);
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete restrict,
  payment_method text not null,
  amount_received numeric(10,2) not null,
  reference_number text,
  normalized_reference_number text,
  payment_status text not null default 'paid',
  verified_by_profile_id uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint payments_method_check check (payment_method in ('gcash', 'bank_transfer', 'cash', 'other')),
  constraint payments_status_check check (payment_status in ('paid')),
  constraint payments_amount_received_check check (amount_received >= 0),
  constraint payments_reference_required_check check (
    payment_method not in ('gcash', 'bank_transfer')
    or nullif(btrim(coalesce(reference_number, '')), '') is not null
  )
);
create index if not exists payments_sale_id_idx
on public.payments(sale_id);
create unique index if not exists payments_reference_unique_idx
on public.payments(payment_method, normalized_reference_number)
where payment_method in ('gcash', 'bank_transfer')
  and normalized_reference_number is not null;
alter table public.inventory_movements
drop constraint if exists inventory_movements_related_sale_id_fkey,
add constraint inventory_movements_related_sale_id_fkey
foreign key (related_sale_id) references public.sales(id) on delete restrict;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.payments enable row level security;
create or replace function public.normalize_payment_reference(p_reference text)
returns text
language sql
immutable
strict
set search_path = public, pg_temp
as $$
  select nullif(regexp_replace(lower(btrim(p_reference)), '[^a-z0-9]', '', 'g'), '');
$$;
create or replace function public.record_quick_physical_sale(
  p_product_id uuid,
  p_package_type text,
  p_custom_quantity integer default null,
  p_custom_amount numeric default null,
  p_payment_method text default 'cash',
  p_reference_number text default null,
  p_notes text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_product public.products%rowtype;
  v_existing_sale public.sales%rowtype;
  v_existing_item public.sale_items%rowtype;
  v_existing_payment public.payments%rowtype;
  v_duplicate_payment record;
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_payment public.payments%rowtype;
  v_movement public.inventory_movements%rowtype;
  v_quantity integer;
  v_single_price numeric(10,2);
  v_bundle_price numeric(10,2);
  v_gross numeric(10,2);
  v_discount numeric(10,2);
  v_final numeric(10,2);
  v_package_label text;
  v_previous integer;
  v_new integer;
  v_payment_method text;
  v_normalized_reference text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  v_payment_method := lower(btrim(coalesce(p_payment_method, 'cash')));
  if v_payment_method not in ('gcash', 'bank_transfer', 'cash', 'other') then
    raise exception 'Invalid payment method.';
  end if;

  if v_payment_method in ('gcash', 'bank_transfer') then
    v_normalized_reference := public.normalize_payment_reference(p_reference_number);
  end if;

  if p_idempotency_key is not null then
    select *
    into v_existing_sale
    from public.sales
    where idempotency_key = nullif(btrim(p_idempotency_key), '');

    if found then
      select *
      into v_existing_item
      from public.sale_items
      where sale_id = v_existing_sale.id
      limit 1;

      select *
      into v_existing_payment
      from public.payments
      where sale_id = v_existing_sale.id
      limit 1;

      if v_existing_item.id is null
        or v_existing_payment.id is null
        or v_existing_item.product_id <> p_product_id
        or v_existing_sale.package_type <> p_package_type
        or v_existing_payment.payment_method is distinct from v_payment_method
        or v_existing_payment.normalized_reference_number is distinct from v_normalized_reference
        or (p_package_type = 'custom' and (
          v_existing_item.quantity is distinct from p_custom_quantity
          or v_existing_sale.total_amount is distinct from p_custom_amount
        )) then
        raise exception 'Idempotency key was already used for a different sale.';
      end if;

      return public.sale_result_json(v_existing_sale.id);
    end if;
  end if;

  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id
    and role = 'admin';

  if not found then
    raise exception 'Quick sale requires an admin profile.';
  end if;

  if p_package_type not in ('buy_1', 'buy_2', 'custom') then
    raise exception 'Invalid sale package.';
  end if;

  if v_payment_method in ('gcash', 'bank_transfer') then
    if v_normalized_reference is null then
      raise exception 'Payment reference is required for this payment method.';
    end if;

    select s.sale_number
    into v_duplicate_payment
    from public.payments p
    join public.sales s on s.id = p.sale_id
    where p.payment_method = v_payment_method
      and p.normalized_reference_number = v_normalized_reference
    limit 1;

    if found then
      raise exception 'Payment reference already exists under Sale #%.' , v_duplicate_payment.sale_number;
    end if;
  end if;

  select *
  into v_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Product not found.';
  end if;

  if not v_product.track_inventory then
    raise exception 'Inventory tracking is disabled for this product.';
  end if;

  v_single_price := coalesce(v_product.default_physical_price, v_product.price_single, 0);

  if p_package_type = 'buy_1' then
    v_quantity := 1;
    v_package_label := 'Buy 1';
    v_gross := v_single_price;
    v_discount := 0;
    v_final := v_single_price;
  elsif p_package_type = 'buy_2' then
    v_quantity := 2;
    v_package_label := 'Buy 2';
    v_bundle_price := coalesce(v_product.price_bundle, v_single_price * 2);
    v_gross := v_single_price * 2;
    v_final := v_bundle_price;
    v_discount := greatest(v_gross - v_final, 0);
  else
    if p_custom_quantity is null or p_custom_quantity <= 0 then
      raise exception 'Custom quantity must be a positive whole number.';
    end if;

    if p_custom_amount is null or p_custom_amount < 0 then
      raise exception 'Custom amount must be zero or greater.';
    end if;

    v_quantity := p_custom_quantity;
    v_package_label := 'Custom';
    v_gross := v_single_price * v_quantity;
    v_final := p_custom_amount;
    v_discount := greatest(v_gross - v_final, 0);
  end if;

  if v_product.current_stock < v_quantity then
    raise exception 'Insufficient stock for this sale.';
  end if;

  v_previous := v_product.current_stock;
  v_new := v_previous - v_quantity;

  insert into public.sales (
    channel,
    handled_by_profile_id,
    status,
    package_type,
    gross_product_amount,
    discount_total,
    total_amount,
    notes,
    idempotency_key
  )
  values (
    'physical',
    p_actor_profile_id,
    'completed',
    p_package_type,
    v_gross,
    v_discount,
    v_final,
    nullif(btrim(coalesce(p_notes, '')), ''),
    nullif(btrim(coalesce(p_idempotency_key, '')), '')
  )
  returning * into v_sale;

  insert into public.sale_items (
    sale_id,
    product_id,
    product_name_snapshot,
    sku_snapshot,
    package_label,
    quantity,
    unit_regular_price,
    gross_amount,
    discount_amount,
    final_amount,
    unit_cost_snapshot
  )
  values (
    v_sale.id,
    v_product.id,
    v_product.name,
    v_product.sku,
    v_package_label,
    v_quantity,
    v_single_price,
    v_gross,
    v_discount,
    v_final,
    v_product.current_unit_cost
  )
  returning * into v_item;

  insert into public.payments (
    sale_id,
    payment_method,
    amount_received,
    reference_number,
    normalized_reference_number,
    payment_status,
    verified_by_profile_id,
    verified_at
  )
  values (
    v_sale.id,
    v_payment_method,
    v_final,
    nullif(btrim(coalesce(p_reference_number, '')), ''),
    v_normalized_reference,
    'paid',
    p_actor_profile_id,
    now()
  )
  returning * into v_payment;

  update public.products
  set current_stock = v_new
  where id = v_product.id;

  insert into public.inventory_movements (
    product_id,
    movement_type,
    quantity_change,
    previous_quantity,
    new_quantity,
    reason,
    notes,
    actor_profile_id,
    related_sale_id,
    reference_id,
    idempotency_key
  )
  values (
    v_product.id,
    'sale_commit',
    -v_quantity,
    v_previous,
    v_new,
    'Quick physical sale',
    nullif(btrim(coalesce(p_notes, '')), ''),
    p_actor_profile_id,
    v_sale.id,
    v_sale.sale_number,
    case
      when p_idempotency_key is null then null
      else nullif(btrim(p_idempotency_key), '') || ':inventory'
    end
  )
  returning * into v_movement;

  return public.sale_result_json(v_sale.id);
exception
  when unique_violation then
    if v_normalized_reference is not null then
      select s.sale_number
      into v_duplicate_payment
      from public.payments p
      join public.sales s on s.id = p.sale_id
      where p.payment_method = v_payment_method
        and p.normalized_reference_number = v_normalized_reference
      limit 1;

      if found then
        raise exception 'Payment reference already exists under Sale #%.' , v_duplicate_payment.sale_number;
      end if;
    end if;

    if p_idempotency_key is not null then
      select *
      into v_existing_sale
      from public.sales
      where idempotency_key = nullif(btrim(p_idempotency_key), '');

      if found then
        select *
        into v_existing_item
        from public.sale_items
        where sale_id = v_existing_sale.id
        limit 1;

        select *
        into v_existing_payment
        from public.payments
        where sale_id = v_existing_sale.id
        limit 1;

        if v_existing_item.id is null
          or v_existing_payment.id is null
          or v_existing_item.product_id <> p_product_id
          or v_existing_sale.package_type <> p_package_type
          or v_existing_payment.payment_method is distinct from v_payment_method
          or v_existing_payment.normalized_reference_number is distinct from v_normalized_reference
          or (p_package_type = 'custom' and (
            v_existing_item.quantity is distinct from p_custom_quantity
            or v_existing_sale.total_amount is distinct from p_custom_amount
          )) then
          raise exception 'Idempotency key was already used for a different sale.';
        end if;

        return public.sale_result_json(v_existing_sale.id);
      end if;
    end if;
    raise;
end;
$$;
create or replace function public.cancel_quick_sale(
  p_sale_id uuid,
  p_reason text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_product public.products%rowtype;
  v_existing_restore public.inventory_movements%rowtype;
  v_previous integer;
  v_new integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id
    and role = 'admin';

  if not found then
    raise exception 'Sale cancellation requires an admin profile.';
  end if;

  select *
  into v_sale
  from public.sales
  where id = p_sale_id
  for update;

  if not found then
    raise exception 'Sale not found.';
  end if;

  if v_sale.status = 'cancelled' then
    return public.sale_result_json(v_sale.id);
  end if;

  select *
  into v_existing_restore
  from public.inventory_movements
  where related_sale_id = v_sale.id
    and movement_type = 'sale_cancel_restore'
  limit 1;

  if found then
    update public.sales
    set
      status = 'cancelled',
      cancelled_at = coalesce(cancelled_at, now()),
      cancelled_by_profile_id = coalesce(cancelled_by_profile_id, p_actor_profile_id),
      cancellation_reason = coalesce(cancellation_reason, nullif(btrim(coalesce(p_reason, '')), ''))
    where id = v_sale.id;

    return public.sale_result_json(v_sale.id);
  end if;

  select *
  into v_item
  from public.sale_items
  where sale_id = v_sale.id
  limit 1;

  if not found then
    raise exception 'Sale item not found.';
  end if;

  select *
  into v_product
  from public.products
  where id = v_item.product_id
  for update;

  if not found then
    raise exception 'Product not found.';
  end if;

  v_previous := v_product.current_stock;
  v_new := v_previous + v_item.quantity;

  update public.products
  set current_stock = v_new
  where id = v_product.id;

  insert into public.inventory_movements (
    product_id,
    movement_type,
    quantity_change,
    previous_quantity,
    new_quantity,
    reason,
    notes,
    actor_profile_id,
    related_sale_id,
    reference_id,
    idempotency_key
  )
  values (
    v_product.id,
    'sale_cancel_restore',
    v_item.quantity,
    v_previous,
    v_new,
    'Sale cancellation',
    nullif(btrim(coalesce(p_reason, '')), ''),
    p_actor_profile_id,
    v_sale.id,
    v_sale.sale_number,
    case
      when p_idempotency_key is null then null
      else nullif(btrim(p_idempotency_key), '') || ':inventory'
    end
  );

  update public.sales
  set
    status = 'cancelled',
    cancelled_at = now(),
    cancelled_by_profile_id = p_actor_profile_id,
    cancellation_reason = nullif(btrim(coalesce(p_reason, '')), '')
  where id = v_sale.id;

  return public.sale_result_json(v_sale.id);
end;
$$;
create or replace function public.sale_result_json(p_sale_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'saleId', s.id,
    'saleNumber', s.sale_number,
    'status', s.status,
    'productId', si.product_id,
    'productName', si.product_name_snapshot,
    'packageLabel', si.package_label,
    'quantity', si.quantity,
    'grossAmount', si.gross_amount,
    'discountAmount', si.discount_amount,
    'finalAmount', si.final_amount,
    'unitCostSnapshot', si.unit_cost_snapshot,
    'paymentMethod', p.payment_method,
    'paymentReference', p.reference_number,
    'previousStock', im.previous_quantity,
    'newStock', im.new_quantity,
    'movementId', im.id,
    'createdAt', s.created_at
  )
  from public.sales s
  join public.sale_items si on si.sale_id = s.id
  join public.payments p on p.sale_id = s.id
  left join lateral (
    select *
    from public.inventory_movements movement
    where movement.related_sale_id = s.id
      and movement.movement_type in ('sale_commit', 'sale_cancel_restore')
    order by movement.created_at desc
    limit 1
  ) im on true
  where s.id = p_sale_id
  limit 1;
$$;

-- Source: 202609040001_bulk_reseller_pricing.sql
alter table public.products
add column if not exists bulk_enabled boolean not null default false,
add column if not exists bulk_tier_1_min integer not null default 10,
add column if not exists bulk_tier_1_max integer not null default 24,
add column if not exists bulk_tier_1_unit_price numeric(10,2),
add column if not exists bulk_tier_2_min integer not null default 25,
add column if not exists bulk_tier_2_unit_price numeric(10,2);
alter table public.products
drop constraint if exists products_bulk_tiers_check,
add constraint products_bulk_tiers_check check (
  bulk_tier_1_min > 0
  and bulk_tier_1_max >= bulk_tier_1_min
  and bulk_tier_2_min > bulk_tier_1_max
  and (bulk_tier_1_unit_price is null or bulk_tier_1_unit_price >= 0)
  and (bulk_tier_2_unit_price is null or bulk_tier_2_unit_price >= 0)
  and (
    not bulk_enabled
    or (
      bulk_tier_1_unit_price is not null
      and bulk_tier_2_unit_price is not null
    )
  )
);
alter table public.sales
drop constraint if exists sales_status_check,
add constraint sales_status_check check (status in ('pending', 'completed', 'cancelled'));
alter table public.sales
drop constraint if exists sales_package_type_check,
add constraint sales_package_type_check check (package_type in ('buy_1', 'buy_2', 'bulk', 'custom'));
alter table public.sales
add column if not exists completed_at timestamptz;
alter table public.sales
add column if not exists deleted_at timestamptz,
add column if not exists deleted_by_profile_id uuid references public.profiles(id) on delete set null,
add column if not exists delete_reason text;
create index if not exists sales_completed_at_idx
on public.sales(completed_at desc);
create index if not exists sales_deleted_at_idx
on public.sales(deleted_at);
alter table public.inventory_movements
drop constraint if exists inventory_movements_type_check,
add constraint inventory_movements_type_check check (
  movement_type in (
    'initial_stock',
    'restock',
    'manual_adjustment',
    'damage',
    'lost',
    'promotional_giveaway',
    'sample_unit',
    'inventory_correction',
    'returned_item',
    'other',
    'sale_commit',
    'sale_cancel_restore',
    'sale_delete_restore',
    'refund_restore'
  )
);
alter table public.payments
drop constraint if exists payments_status_check,
add constraint payments_status_check check (payment_status in ('pending', 'paid'));
alter table public.payments
drop constraint if exists payments_reference_required_check;
alter table public.sale_items
add column if not exists bulk_unit_price numeric(10,2),
add column if not exists pricing_tier_label text;
alter table public.sale_items
drop constraint if exists sale_items_bulk_price_check,
add constraint sale_items_bulk_price_check check (
  bulk_unit_price is null or bulk_unit_price >= 0
);
create table if not exists public.sale_expenses (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete restrict,
  expense_type text not null,
  amount numeric(10,2) not null,
  description text,
  created_by_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint sale_expenses_type_check check (
    expense_type in (
      'gas_transportation',
      'shipping_delivery',
      'packaging',
      'printing_customization',
      'commission',
      'other'
    )
  ),
  constraint sale_expenses_amount_check check (amount >= 0)
);
create index if not exists sale_expenses_sale_id_idx
on public.sale_expenses(sale_id);
create index if not exists sale_expenses_created_at_idx
on public.sale_expenses(created_at desc);
alter table public.sale_expenses enable row level security;
drop function if exists public.record_quick_physical_sale(uuid, text, integer, numeric, text, text, text, uuid, text);
drop function if exists public.record_quick_physical_sale(uuid, text, integer, numeric, text, text, text, uuid, text, text);
drop function if exists public.record_quick_physical_sale(uuid, text, integer, numeric, text, text, text, uuid, text, text, jsonb);
drop function if exists public.record_quick_physical_sale(uuid, text, integer, numeric, text, text, text, uuid, text, text, timestamptz, jsonb);
create or replace function public.record_quick_physical_sale(
  p_product_id uuid,
  p_package_type text,
  p_custom_quantity integer default null,
  p_custom_amount numeric default null,
  p_payment_method text default 'cash',
  p_reference_number text default null,
  p_notes text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null,
  p_sale_status text default 'completed',
  p_completed_at timestamptz default null,
  p_sale_expenses jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_product public.products%rowtype;
  v_existing_sale public.sales%rowtype;
  v_existing_item public.sale_items%rowtype;
  v_existing_payment public.payments%rowtype;
  v_duplicate_payment record;
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_payment public.payments%rowtype;
  v_movement public.inventory_movements%rowtype;
  v_quantity integer;
  v_single_price numeric(10,2);
  v_bundle_price numeric(10,2);
  v_bulk_unit_price numeric(10,2);
  v_gross numeric(10,2);
  v_discount numeric(10,2);
  v_final numeric(10,2);
  v_package_label text;
  v_pricing_tier_label text;
  v_previous integer;
  v_new integer;
  v_payment_method text;
  v_normalized_reference text;
  v_sale_status text;
  v_completed_at timestamptz;
  v_requested_package text;
  v_effective_package text;
  v_expense jsonb;
  v_expense_type text;
  v_expense_amount numeric(10,2);
  v_expense_description text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  v_payment_method := lower(btrim(coalesce(p_payment_method, 'cash')));
  if v_payment_method not in ('gcash', 'bank_transfer', 'cash', 'other') then
    raise exception 'Invalid payment method.';
  end if;

  v_sale_status := lower(btrim(coalesce(p_sale_status, 'completed')));
  if v_sale_status not in ('pending', 'completed') then
    raise exception 'Invalid sale status.';
  end if;

  v_completed_at := case
    when v_sale_status = 'completed' then coalesce(p_completed_at, now())
    else null
  end;

  if v_completed_at is not null and v_completed_at > now() then
    raise exception 'Sold date and time cannot be in the future.';
  end if;

  v_requested_package := lower(btrim(coalesce(p_package_type, 'buy_1')));
  if v_requested_package not in ('buy_1', 'buy_2', 'bulk', 'custom') then
    raise exception 'Invalid sale package.';
  end if;

  v_effective_package := v_requested_package;
  if v_requested_package = 'bulk' and p_custom_quantity = 1 then
    v_effective_package := 'buy_1';
  elsif v_requested_package = 'bulk' and p_custom_quantity = 2 then
    v_effective_package := 'buy_2';
  end if;

  if v_payment_method in ('gcash', 'bank_transfer') and nullif(btrim(coalesce(p_reference_number, '')), '') is not null then
    v_normalized_reference := public.normalize_payment_reference(p_reference_number);
  end if;

  if p_idempotency_key is not null then
    select *
    into v_existing_sale
    from public.sales
    where idempotency_key = nullif(btrim(p_idempotency_key), '');

    if found then
      select *
      into v_existing_item
      from public.sale_items
      where sale_id = v_existing_sale.id
      limit 1;

      select *
      into v_existing_payment
      from public.payments
      where sale_id = v_existing_sale.id
      limit 1;

      if v_existing_item.id is null
        or v_existing_payment.id is null
        or v_existing_item.product_id <> p_product_id
        or v_existing_sale.package_type <> v_effective_package
        or v_existing_sale.status <> v_sale_status
        or (p_completed_at is not null and v_existing_sale.completed_at is distinct from v_completed_at)
        or v_existing_payment.payment_method is distinct from v_payment_method
        or v_existing_payment.normalized_reference_number is distinct from v_normalized_reference
        or ((v_effective_package = 'custom' or v_effective_package = 'bulk') and (
          v_existing_item.quantity is distinct from p_custom_quantity
          or (v_effective_package = 'custom' and v_existing_sale.total_amount is distinct from p_custom_amount)
        )) then
        raise exception 'Idempotency key was already used for a different sale.';
      end if;

      return public.sale_result_json(v_existing_sale.id);
    end if;
  end if;

  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id
    and role = 'admin';

  if not found then
    raise exception 'Quick sale requires an admin profile.';
  end if;

  if p_sale_expenses is not null and jsonb_typeof(p_sale_expenses) <> 'array' then
    raise exception 'Sale deductions must be an array.';
  end if;

  if v_payment_method in ('gcash', 'bank_transfer') and v_normalized_reference is not null then
    select s.sale_number
    into v_duplicate_payment
    from public.payments p
    join public.sales s on s.id = p.sale_id
    where p.payment_method = v_payment_method
      and p.normalized_reference_number = v_normalized_reference
    limit 1;

    if found then
      raise exception 'Payment reference already exists under Sale #%.' , v_duplicate_payment.sale_number;
    end if;
  end if;

  select *
  into v_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Product not found.';
  end if;

  if not v_product.track_inventory then
    raise exception 'Inventory tracking is disabled for this product.';
  end if;

  v_single_price := coalesce(v_product.default_physical_price, v_product.price_single, 0);

  if v_effective_package = 'buy_1' then
    v_quantity := 1;
    v_package_label := 'Buy 1';
    v_gross := v_single_price;
    v_discount := 0;
    v_final := v_single_price;
  elsif v_effective_package = 'buy_2' then
    v_quantity := 2;
    v_package_label := 'Buy 2';
    v_bundle_price := coalesce(v_product.price_bundle, v_single_price * 2);
    v_gross := v_single_price * 2;
    v_final := v_bundle_price;
    v_discount := greatest(v_gross - v_final, 0);
  elsif v_effective_package = 'bulk' then
    if not v_product.bulk_enabled then
      raise exception 'Bulk pricing is not enabled for this product.';
    end if;

    if p_custom_quantity is null or p_custom_quantity <= 0 then
      raise exception 'Bulk quantity must be a positive whole number.';
    end if;

    if p_custom_quantity between 3 and 9 then
      raise exception 'Bulk pricing starts at 10 units.';
    end if;

    if p_custom_quantity < v_product.bulk_tier_1_min then
      raise exception 'Bulk pricing starts at 10 units.';
    end if;

    v_quantity := p_custom_quantity;
    v_gross := v_single_price * v_quantity;
    v_package_label := 'Bulk / Reseller';

    if v_quantity >= v_product.bulk_tier_2_min then
      v_bulk_unit_price := v_product.bulk_tier_2_unit_price;
      v_pricing_tier_label := '25+ Cards';
    elsif v_quantity between v_product.bulk_tier_1_min and v_product.bulk_tier_1_max then
      v_bulk_unit_price := v_product.bulk_tier_1_unit_price;
      v_pricing_tier_label := '10-24 Cards';
    else
      raise exception 'Bulk pricing starts at 10 units.';
    end if;

    if v_bulk_unit_price is null then
      raise exception 'Bulk pricing is not fully configured for this product.';
    end if;

    v_final := v_quantity * v_bulk_unit_price;
    v_discount := greatest(v_gross - v_final, 0);
  else
    if p_custom_quantity is null or p_custom_quantity <= 0 then
      raise exception 'Custom quantity must be a positive whole number.';
    end if;

    if p_custom_amount is null or p_custom_amount < 0 then
      raise exception 'Custom amount must be zero or greater.';
    end if;

    v_quantity := p_custom_quantity;
    v_package_label := 'Custom';
    v_gross := v_single_price * v_quantity;
    v_final := p_custom_amount;
    v_discount := greatest(v_gross - v_final, 0);
  end if;

  v_previous := v_product.current_stock;
  v_new := v_previous;

  if v_sale_status = 'completed' then
    if v_product.current_stock < v_quantity then
      raise exception 'Insufficient stock for this sale.';
    end if;

    v_new := v_previous - v_quantity;
  end if;

  insert into public.sales (
    channel,
    handled_by_profile_id,
    status,
    package_type,
    gross_product_amount,
    discount_total,
    total_amount,
    notes,
    idempotency_key,
    completed_at
  )
  values (
    'physical',
    p_actor_profile_id,
    v_sale_status,
    v_effective_package,
    v_gross,
    v_discount,
    v_final,
    nullif(btrim(coalesce(p_notes, '')), ''),
    nullif(btrim(coalesce(p_idempotency_key, '')), ''),
    v_completed_at
  )
  returning * into v_sale;

  insert into public.sale_items (
    sale_id,
    product_id,
    product_name_snapshot,
    sku_snapshot,
    package_label,
    quantity,
    unit_regular_price,
    bulk_unit_price,
    pricing_tier_label,
    gross_amount,
    discount_amount,
    final_amount,
    unit_cost_snapshot
  )
  values (
    v_sale.id,
    v_product.id,
    v_product.name,
    v_product.sku,
    v_package_label,
    v_quantity,
    v_single_price,
    v_bulk_unit_price,
    v_pricing_tier_label,
    v_gross,
    v_discount,
    v_final,
    v_product.current_unit_cost
  )
  returning * into v_item;

  insert into public.payments (
    sale_id,
    payment_method,
    amount_received,
    reference_number,
    normalized_reference_number,
    payment_status,
    verified_by_profile_id,
    verified_at
  )
  values (
    v_sale.id,
    v_payment_method,
    v_final,
    nullif(btrim(coalesce(p_reference_number, '')), ''),
    v_normalized_reference,
    case when v_sale_status = 'completed' then 'paid' else 'pending' end,
    case when v_sale_status = 'completed' then p_actor_profile_id else null end,
    case when v_sale_status = 'completed' then now() else null end
  )
  returning * into v_payment;

  for v_expense in
    select value from jsonb_array_elements(coalesce(p_sale_expenses, '[]'::jsonb))
  loop
    v_expense_type := lower(btrim(coalesce(v_expense ->> 'expenseType', v_expense ->> 'expense_type', '')));
    v_expense_description := nullif(btrim(coalesce(v_expense ->> 'description', '')), '');

    if v_expense_type not in (
      'gas_transportation',
      'shipping_delivery',
      'packaging',
      'printing_customization',
      'commission',
      'other'
    ) then
      raise exception 'Invalid sale deduction type.';
    end if;

    if nullif(btrim(coalesce(v_expense ->> 'amount', '')), '') is null then
      raise exception 'Sale deduction amount is required.';
    end if;

    v_expense_amount := (v_expense ->> 'amount')::numeric;
    if v_expense_amount < 0 then
      raise exception 'Sale deduction amount must be zero or greater.';
    end if;

    insert into public.sale_expenses (
      sale_id,
      expense_type,
      amount,
      description,
      created_by_profile_id
    )
    values (
      v_sale.id,
      v_expense_type,
      v_expense_amount,
      v_expense_description,
      p_actor_profile_id
    );
  end loop;

  if v_sale_status = 'completed' then
    update public.products
    set current_stock = v_new
    where id = v_product.id;

    insert into public.inventory_movements (
      product_id,
      movement_type,
      quantity_change,
      previous_quantity,
      new_quantity,
      reason,
      notes,
      actor_profile_id,
      related_sale_id,
      reference_id,
      idempotency_key
    )
    values (
      v_product.id,
      'sale_commit',
      -v_quantity,
      v_previous,
      v_new,
      'Quick physical sale',
      nullif(btrim(coalesce(p_notes, '')), ''),
      p_actor_profile_id,
      v_sale.id,
      v_sale.sale_number,
      case
        when p_idempotency_key is null then null
        else nullif(btrim(p_idempotency_key), '') || ':inventory'
      end
    )
    returning * into v_movement;
  end if;

  return public.sale_result_json(v_sale.id);
exception
  when unique_violation then
    if v_normalized_reference is not null then
      select s.sale_number
      into v_duplicate_payment
      from public.payments p
      join public.sales s on s.id = p.sale_id
      where p.payment_method = v_payment_method
        and p.normalized_reference_number = v_normalized_reference
      limit 1;

      if found then
        raise exception 'Payment reference already exists under Sale #%.' , v_duplicate_payment.sale_number;
      end if;
    end if;

    if p_idempotency_key is not null then
      select *
      into v_existing_sale
      from public.sales
      where idempotency_key = nullif(btrim(p_idempotency_key), '');

      if found then
        select *
        into v_existing_item
        from public.sale_items
        where sale_id = v_existing_sale.id
        limit 1;

        select *
        into v_existing_payment
        from public.payments
        where sale_id = v_existing_sale.id
        limit 1;

        if v_existing_item.id is null
          or v_existing_payment.id is null
          or v_existing_item.product_id <> p_product_id
          or v_existing_sale.package_type <> v_effective_package
          or v_existing_sale.status <> v_sale_status
          or (p_completed_at is not null and v_existing_sale.completed_at is distinct from v_completed_at)
          or v_existing_payment.payment_method is distinct from v_payment_method
          or v_existing_payment.normalized_reference_number is distinct from v_normalized_reference
          or ((v_effective_package = 'custom' or v_effective_package = 'bulk') and (
            v_existing_item.quantity is distinct from p_custom_quantity
            or (v_effective_package = 'custom' and v_existing_sale.total_amount is distinct from p_custom_amount)
          )) then
          raise exception 'Idempotency key was already used for a different sale.';
        end if;

        return public.sale_result_json(v_existing_sale.id);
      end if;
    end if;
    raise;
end;
$$;
drop function if exists public.complete_pending_quick_sale(uuid, uuid, text);
drop function if exists public.complete_pending_quick_sale(uuid, uuid, text, timestamptz);
create or replace function public.complete_pending_quick_sale(
  p_sale_id uuid,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null,
  p_completed_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_product public.products%rowtype;
  v_existing_commit public.inventory_movements%rowtype;
  v_completed_at timestamptz;
  v_previous integer;
  v_new integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  v_completed_at := coalesce(p_completed_at, now());

  if v_completed_at > now() then
    raise exception 'Sold date and time cannot be in the future.';
  end if;

  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id
    and role = 'admin';

  if not found then
    raise exception 'Sale completion requires an admin profile.';
  end if;

  select *
  into v_sale
  from public.sales
  where id = p_sale_id
  for update;

  if not found then
    raise exception 'Sale not found.';
  end if;

  if v_sale.status = 'cancelled' then
    raise exception 'Cancelled sales cannot be marked sold.';
  end if;

  if v_sale.status = 'completed' then
    return public.sale_result_json(v_sale.id);
  end if;

  select *
  into v_item
  from public.sale_items
  where sale_id = v_sale.id
  limit 1;

  if not found then
    raise exception 'Sale item not found.';
  end if;

  select *
  into v_product
  from public.products
  where id = v_item.product_id
  for update;

  if not found then
    raise exception 'Product not found.';
  end if;

  if not v_product.track_inventory then
    raise exception 'Inventory tracking is disabled for this product.';
  end if;

  select *
  into v_existing_commit
  from public.inventory_movements
  where related_sale_id = v_sale.id
    and movement_type = 'sale_commit'
  limit 1;

  if found then
    update public.sales
    set
      status = 'completed',
      completed_at = coalesce(completed_at, v_completed_at)
    where id = v_sale.id;

    update public.payments
    set
      payment_status = 'paid',
      verified_by_profile_id = coalesce(verified_by_profile_id, p_actor_profile_id),
      verified_at = coalesce(verified_at, now())
    where sale_id = v_sale.id;

    return public.sale_result_json(v_sale.id);
  end if;

  if v_product.current_stock < v_item.quantity then
    raise exception 'Insufficient stock for this sale.';
  end if;

  v_previous := v_product.current_stock;
  v_new := v_previous - v_item.quantity;

  update public.products
  set current_stock = v_new
  where id = v_product.id;

  insert into public.inventory_movements (
    product_id,
    movement_type,
    quantity_change,
    previous_quantity,
    new_quantity,
    reason,
    notes,
    actor_profile_id,
    related_sale_id,
    reference_id,
    idempotency_key
  )
  values (
    v_product.id,
    'sale_commit',
    -v_item.quantity,
    v_previous,
    v_new,
    'Quick physical sale',
    v_sale.notes,
    p_actor_profile_id,
    v_sale.id,
    v_sale.sale_number,
    case
      when p_idempotency_key is null then null
      else nullif(btrim(p_idempotency_key), '') || ':inventory'
    end
  );

  update public.sales
  set
    status = 'completed',
    completed_at = coalesce(completed_at, v_completed_at)
  where id = v_sale.id;

  update public.payments
  set
    payment_status = 'paid',
    verified_by_profile_id = coalesce(verified_by_profile_id, p_actor_profile_id),
    verified_at = coalesce(verified_at, now())
  where sale_id = v_sale.id;

  return public.sale_result_json(v_sale.id);
end;
$$;
create or replace function public.cancel_quick_sale(
  p_sale_id uuid,
  p_reason text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_product public.products%rowtype;
  v_existing_restore public.inventory_movements%rowtype;
  v_existing_commit public.inventory_movements%rowtype;
  v_previous integer;
  v_new integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id
    and role = 'admin';

  if not found then
    raise exception 'Sale cancellation requires an admin profile.';
  end if;

  select *
  into v_sale
  from public.sales
  where id = p_sale_id
  for update;

  if not found then
    raise exception 'Sale not found.';
  end if;

  if v_sale.status = 'cancelled' then
    return public.sale_result_json(v_sale.id);
  end if;

  select *
  into v_item
  from public.sale_items
  where sale_id = v_sale.id
  limit 1;

  if not found then
    raise exception 'Sale item not found.';
  end if;

  select *
  into v_existing_commit
  from public.inventory_movements
  where related_sale_id = v_sale.id
    and movement_type = 'sale_commit'
  limit 1;

  if not found then
    update public.sales
    set
      status = 'cancelled',
      cancelled_at = now(),
      cancelled_by_profile_id = p_actor_profile_id,
      cancellation_reason = nullif(btrim(coalesce(p_reason, '')), '')
    where id = v_sale.id;

    return public.sale_result_json(v_sale.id);
  end if;

  select *
  into v_existing_restore
  from public.inventory_movements
  where related_sale_id = v_sale.id
    and movement_type = 'sale_cancel_restore'
  limit 1;

  if found then
    update public.sales
    set
      status = 'cancelled',
      cancelled_at = coalesce(cancelled_at, now()),
      cancelled_by_profile_id = coalesce(cancelled_by_profile_id, p_actor_profile_id),
      cancellation_reason = coalesce(cancellation_reason, nullif(btrim(coalesce(p_reason, '')), ''))
    where id = v_sale.id;

    return public.sale_result_json(v_sale.id);
  end if;

  select *
  into v_product
  from public.products
  where id = v_item.product_id
  for update;

  if not found then
    raise exception 'Product not found.';
  end if;

  v_previous := v_product.current_stock;
  v_new := v_previous + v_item.quantity;

  update public.products
  set current_stock = v_new
  where id = v_product.id;

  insert into public.inventory_movements (
    product_id,
    movement_type,
    quantity_change,
    previous_quantity,
    new_quantity,
    reason,
    notes,
    actor_profile_id,
    related_sale_id,
    reference_id,
    idempotency_key
  )
  values (
    v_product.id,
    'sale_cancel_restore',
    v_item.quantity,
    v_previous,
    v_new,
    'Sale cancellation',
    nullif(btrim(coalesce(p_reason, '')), ''),
    p_actor_profile_id,
    v_sale.id,
    v_sale.sale_number,
    case
      when p_idempotency_key is null then null
      else nullif(btrim(p_idempotency_key), '') || ':inventory'
    end
  );

  update public.sales
  set
    status = 'cancelled',
    cancelled_at = now(),
    cancelled_by_profile_id = p_actor_profile_id,
    cancellation_reason = nullif(btrim(coalesce(p_reason, '')), '')
  where id = v_sale.id;

  return public.sale_result_json(v_sale.id);
end;
$$;
create or replace function public.replace_sale_expenses(
  p_sale_id uuid,
  p_actor_profile_id uuid,
  p_sale_expenses jsonb default '[]'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_expense jsonb;
  v_expense_type text;
  v_expense_amount numeric(10,2);
  v_expense_description text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  if p_sale_expenses is not null and jsonb_typeof(p_sale_expenses) <> 'array' then
    raise exception 'Sale deductions must be an array.';
  end if;

  delete from public.sale_expenses
  where sale_id = p_sale_id;

  for v_expense in
    select value from jsonb_array_elements(coalesce(p_sale_expenses, '[]'::jsonb))
  loop
    v_expense_type := lower(btrim(coalesce(v_expense ->> 'expenseType', v_expense ->> 'expense_type', '')));
    v_expense_description := nullif(btrim(coalesce(v_expense ->> 'description', '')), '');

    if v_expense_type not in (
      'gas_transportation',
      'shipping_delivery',
      'packaging',
      'printing_customization',
      'commission',
      'other'
    ) then
      raise exception 'Invalid sale deduction type.';
    end if;

    if nullif(btrim(coalesce(v_expense ->> 'amount', '')), '') is null then
      raise exception 'Sale deduction amount is required.';
    end if;

    v_expense_amount := (v_expense ->> 'amount')::numeric;
    if v_expense_amount < 0 then
      raise exception 'Sale deduction amount must be zero or greater.';
    end if;

    insert into public.sale_expenses (
      sale_id,
      expense_type,
      amount,
      description,
      created_by_profile_id
    )
    values (
      p_sale_id,
      v_expense_type,
      v_expense_amount,
      v_expense_description,
      p_actor_profile_id
    );
  end loop;
end;
$$;
create or replace function public.update_quick_sale(
  p_sale_id uuid,
  p_product_id uuid default null,
  p_package_type text default null,
  p_custom_quantity integer default null,
  p_custom_amount numeric default null,
  p_payment_method text default null,
  p_reference_number text default null,
  p_notes text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null,
  p_completed_at timestamptz default null,
  p_sale_expenses jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_product public.products%rowtype;
  v_payment public.payments%rowtype;
  v_duplicate_payment record;
  v_payment_method text;
  v_normalized_reference text;
  v_package_type text;
  v_effective_package text;
  v_quantity integer;
  v_single_price numeric(10,2);
  v_bundle_price numeric(10,2);
  v_bulk_unit_price numeric(10,2);
  v_gross numeric(10,2);
  v_discount numeric(10,2);
  v_final numeric(10,2);
  v_package_label text;
  v_pricing_tier_label text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select * into v_actor from public.profiles where id = p_actor_profile_id and role = 'admin';
  if not found then raise exception 'Sale update requires an admin profile.'; end if;

  select * into v_sale from public.sales where id = p_sale_id for update;
  if not found then raise exception 'Sale not found.'; end if;
  if v_sale.deleted_at is not null then raise exception 'Deleted sales cannot be edited.'; end if;

  select * into v_item from public.sale_items where sale_id = v_sale.id limit 1;
  if not found then raise exception 'Sale item not found.'; end if;

  select * into v_payment from public.payments where sale_id = v_sale.id limit 1;
  if not found then raise exception 'Payment not found.'; end if;

  v_payment_method := lower(btrim(coalesce(p_payment_method, v_payment.payment_method)));
  if v_payment_method not in ('gcash', 'bank_transfer', 'cash', 'other') then
    raise exception 'Invalid payment method.';
  end if;

  if v_payment_method in ('gcash', 'bank_transfer') and nullif(btrim(coalesce(p_reference_number, '')), '') is not null then
    v_normalized_reference := public.normalize_payment_reference(p_reference_number);

    select s.sale_number
    into v_duplicate_payment
    from public.payments p
    join public.sales s on s.id = p.sale_id
    where p.payment_method = v_payment_method
      and p.normalized_reference_number = v_normalized_reference
      and p.id <> v_payment.id
    limit 1;

    if found then
      raise exception 'Payment reference already exists under Sale #%.' , v_duplicate_payment.sale_number;
    end if;
  end if;

  if v_sale.status = 'pending' then
    v_package_type := lower(btrim(coalesce(p_package_type, v_sale.package_type)));
    if v_package_type not in ('buy_1', 'buy_2', 'bulk', 'custom') then
      raise exception 'Invalid sale package.';
    end if;

    v_effective_package := v_package_type;
    if v_package_type = 'bulk' and p_custom_quantity = 1 then
      v_effective_package := 'buy_1';
    elsif v_package_type = 'bulk' and p_custom_quantity = 2 then
      v_effective_package := 'buy_2';
    end if;

    select * into v_product from public.products where id = coalesce(p_product_id, v_item.product_id) for update;
    if not found then raise exception 'Product not found.'; end if;
    if not v_product.track_inventory then raise exception 'Inventory tracking is disabled for this product.'; end if;

    v_single_price := coalesce(v_product.default_physical_price, v_product.price_single, 0);

    if v_effective_package = 'buy_1' then
      v_quantity := 1; v_package_label := 'Buy 1'; v_gross := v_single_price; v_discount := 0; v_final := v_single_price;
    elsif v_effective_package = 'buy_2' then
      v_quantity := 2; v_package_label := 'Buy 2'; v_bundle_price := coalesce(v_product.price_bundle, v_single_price * 2);
      v_gross := v_single_price * 2; v_final := v_bundle_price; v_discount := greatest(v_gross - v_final, 0);
    elsif v_effective_package = 'bulk' then
      if not v_product.bulk_enabled then raise exception 'Bulk pricing is not enabled for this product.'; end if;
      if p_custom_quantity is null or p_custom_quantity <= 0 then raise exception 'Bulk quantity must be a positive whole number.'; end if;
      if p_custom_quantity < v_product.bulk_tier_1_min then raise exception 'Bulk pricing starts at 10 units.'; end if;
      v_quantity := p_custom_quantity; v_gross := v_single_price * v_quantity; v_package_label := 'Bulk / Reseller';
      if v_quantity >= v_product.bulk_tier_2_min then
        v_bulk_unit_price := v_product.bulk_tier_2_unit_price; v_pricing_tier_label := '25+ Cards';
      elsif v_quantity between v_product.bulk_tier_1_min and v_product.bulk_tier_1_max then
        v_bulk_unit_price := v_product.bulk_tier_1_unit_price; v_pricing_tier_label := '10-24 Cards';
      else
        raise exception 'Bulk pricing starts at 10 units.';
      end if;
      if v_bulk_unit_price is null then raise exception 'Bulk pricing is not fully configured for this product.'; end if;
      v_final := v_quantity * v_bulk_unit_price; v_discount := greatest(v_gross - v_final, 0);
    else
      if p_custom_quantity is null or p_custom_quantity <= 0 then raise exception 'Custom quantity must be a positive whole number.'; end if;
      if p_custom_amount is null or p_custom_amount < 0 then raise exception 'Custom amount must be zero or greater.'; end if;
      v_quantity := p_custom_quantity; v_package_label := 'Custom'; v_gross := v_single_price * v_quantity;
      v_final := p_custom_amount; v_discount := greatest(v_gross - v_final, 0);
    end if;

    update public.sales
    set package_type = v_effective_package,
        gross_product_amount = v_gross,
        discount_total = v_discount,
        total_amount = v_final,
        completed_at = null,
        notes = nullif(btrim(coalesce(p_notes, '')), '')
    where id = v_sale.id;

    update public.sale_items
    set product_id = v_product.id,
        product_name_snapshot = v_product.name,
        sku_snapshot = v_product.sku,
        package_label = v_package_label,
        quantity = v_quantity,
        unit_regular_price = v_single_price,
        bulk_unit_price = v_bulk_unit_price,
        pricing_tier_label = v_pricing_tier_label,
        gross_amount = v_gross,
        discount_amount = v_discount,
        final_amount = v_final,
        unit_cost_snapshot = v_product.current_unit_cost
    where id = v_item.id;

    update public.payments
    set payment_method = v_payment_method,
        amount_received = v_final,
        reference_number = nullif(btrim(coalesce(p_reference_number, '')), ''),
        normalized_reference_number = v_normalized_reference,
        payment_status = 'pending',
        verified_by_profile_id = null,
        verified_at = null
    where id = v_payment.id;
  elsif v_sale.status = 'completed' then
    if p_completed_at is not null and p_completed_at > now() then
      raise exception 'Sold date and time cannot be in the future.';
    end if;

    update public.sales
    set completed_at = coalesce(p_completed_at, completed_at),
        notes = nullif(btrim(coalesce(p_notes, '')), '')
    where id = v_sale.id;

    update public.payments
    set payment_method = v_payment_method,
        reference_number = nullif(btrim(coalesce(p_reference_number, '')), ''),
        normalized_reference_number = v_normalized_reference
    where id = v_payment.id;
  elsif v_sale.status = 'cancelled' then
    update public.sales
    set notes = nullif(btrim(coalesce(p_notes, '')), '')
    where id = v_sale.id;
  else
    raise exception 'Invalid sale status.';
  end if;

  if v_sale.status <> 'cancelled' then
    perform public.replace_sale_expenses(v_sale.id, p_actor_profile_id, p_sale_expenses);
  end if;
  return public.sale_result_json(v_sale.id);
end;
$$;
create or replace function public.soft_delete_quick_sale(
  p_sale_id uuid,
  p_reason text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_product public.products%rowtype;
  v_existing_commit public.inventory_movements%rowtype;
  v_existing_cancel_restore public.inventory_movements%rowtype;
  v_existing_delete_restore public.inventory_movements%rowtype;
  v_previous integer;
  v_new integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select * into v_actor from public.profiles where id = p_actor_profile_id and role = 'admin';
  if not found then raise exception 'Sale deletion requires an admin profile.'; end if;

  select * into v_sale from public.sales where id = p_sale_id for update;
  if not found then raise exception 'Sale not found.'; end if;
  if v_sale.deleted_at is not null then return public.sale_result_json(v_sale.id); end if;

  select * into v_item from public.sale_items where sale_id = v_sale.id limit 1;
  if not found then raise exception 'Sale item not found.'; end if;

  if v_sale.status = 'completed' then
    select * into v_existing_commit from public.inventory_movements
    where related_sale_id = v_sale.id and movement_type = 'sale_commit' limit 1;

    select * into v_existing_cancel_restore from public.inventory_movements
    where related_sale_id = v_sale.id and movement_type = 'sale_cancel_restore' limit 1;

    select * into v_existing_delete_restore from public.inventory_movements
    where related_sale_id = v_sale.id and movement_type = 'sale_delete_restore' limit 1;

    if found then
      null;
    elsif v_existing_commit.id is not null and v_existing_cancel_restore.id is null then
      select * into v_product from public.products where id = v_item.product_id for update;
      if not found then raise exception 'Product not found.'; end if;

      v_previous := v_product.current_stock;
      v_new := v_previous + v_item.quantity;

      update public.products set current_stock = v_new where id = v_product.id;

      insert into public.inventory_movements (
        product_id, movement_type, quantity_change, previous_quantity, new_quantity,
        reason, notes, actor_profile_id, related_sale_id, reference_id, idempotency_key
      )
      values (
        v_product.id, 'sale_delete_restore', v_item.quantity, v_previous, v_new,
        'Sale soft delete', nullif(btrim(coalesce(p_reason, '')), ''),
        p_actor_profile_id, v_sale.id, v_sale.sale_number,
        case when p_idempotency_key is null then null else nullif(btrim(p_idempotency_key), '') || ':inventory' end
      );
    end if;
  end if;

  update public.sales
  set deleted_at = now(),
      deleted_by_profile_id = p_actor_profile_id,
      delete_reason = nullif(btrim(coalesce(p_reason, '')), '')
  where id = v_sale.id;

  return public.sale_result_json(v_sale.id);
end;
$$;
create or replace function public.sale_result_json(p_sale_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'saleId', s.id,
    'saleNumber', s.sale_number,
    'status', s.status,
    'productId', si.product_id,
    'productName', si.product_name_snapshot,
    'packageLabel', si.package_label,
    'pricingTierLabel', si.pricing_tier_label,
    'quantity', si.quantity,
    'regularUnitPrice', si.unit_regular_price,
    'bulkUnitPrice', si.bulk_unit_price,
    'grossAmount', si.gross_amount,
    'discountAmount', si.discount_amount,
    'finalAmount', si.final_amount,
    'unitCostSnapshot', si.unit_cost_snapshot,
    'paymentMethod', p.payment_method,
    'paymentReference', p.reference_number,
    'previousStock', im.previous_quantity,
    'newStock', im.new_quantity,
    'movementId', im.id,
    'totalDirectDeductions', expense_summary.total_direct_deductions,
    'netAfterDeductions', si.final_amount - expense_summary.total_direct_deductions,
    'expenses', expense_summary.expenses,
    'createdAt', s.created_at,
    'completedAt', s.completed_at
  )
  from public.sales s
  join public.sale_items si on si.sale_id = s.id
  join public.payments p on p.sale_id = s.id
  left join lateral (
    select *
    from public.inventory_movements movement
    where movement.related_sale_id = s.id
      and movement.movement_type in ('sale_commit', 'sale_cancel_restore')
    order by movement.created_at desc
    limit 1
  ) im on true
  left join lateral (
    select
      coalesce(sum(expense.amount), 0) as total_direct_deductions,
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', expense.id,
            'sale_id', expense.sale_id,
            'expense_type', expense.expense_type,
            'amount', expense.amount,
            'description', expense.description,
            'created_by_profile_id', expense.created_by_profile_id,
            'created_at', expense.created_at
          )
          order by expense.created_at asc
        ) filter (where expense.id is not null),
        '[]'::jsonb
      ) as expenses
    from public.sale_expenses expense
    where expense.sale_id = s.id
  ) expense_summary on true
  where s.id = p_sale_id
  limit 1;
$$;

-- Source: 202609060001_combo_quick_sales.sql
alter table public.sales
drop constraint if exists sales_package_type_check,
add constraint sales_package_type_check check (package_type in ('buy_1', 'buy_2', 'bulk', 'custom', 'combo'));
create or replace function public.quick_sale_items_snapshot(
  p_sale_items jsonb default '[]'::jsonb,
  p_product_id uuid default null,
  p_package_type text default 'buy_1',
  p_custom_quantity integer default null,
  p_custom_amount numeric default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_items_input jsonb;
  v_input jsonb;
  v_product public.products%rowtype;
  v_product_id uuid;
  v_requested_package text;
  v_effective_package text;
  v_quantity integer;
  v_single_price numeric(10,2);
  v_bundle_price numeric(10,2);
  v_bulk_unit_price numeric(10,2);
  v_gross numeric(10,2);
  v_discount numeric(10,2);
  v_final numeric(10,2);
  v_package_label text;
  v_pricing_tier_label text;
  v_items jsonb := '[]'::jsonb;
  v_count integer := 0;
  v_total_gross numeric(10,2) := 0;
  v_total_discount numeric(10,2) := 0;
  v_total_final numeric(10,2) := 0;
begin
  if p_sale_items is not null and jsonb_typeof(p_sale_items) <> 'array' then
    raise exception 'Sale items must be an array.';
  end if;

  v_items_input := coalesce(p_sale_items, '[]'::jsonb);
  if jsonb_array_length(v_items_input) = 0 then
    if p_product_id is null then
      raise exception 'Product is required.';
    end if;

    v_items_input := jsonb_build_array(jsonb_build_object(
      'productId', p_product_id,
      'packageType', p_package_type,
      'quantity', p_custom_quantity,
      'customAmount', p_custom_amount
    ));
  end if;

  if jsonb_array_length(v_items_input) = 0 then
    raise exception 'At least one sale item is required.';
  end if;

  for v_input in select value from jsonb_array_elements(v_items_input)
  loop
    v_product_id := nullif(coalesce(v_input ->> 'productId', v_input ->> 'product_id', ''), '')::uuid;
    v_requested_package := lower(btrim(coalesce(v_input ->> 'packageType', v_input ->> 'package_type', 'buy_1')));
    v_bulk_unit_price := null;
    v_pricing_tier_label := null;

    if v_product_id is null then
      raise exception 'Product is required for every sale item.';
    end if;

    if v_requested_package not in ('buy_1', 'buy_2', 'bulk', 'custom') then
      raise exception 'Invalid sale package.';
    end if;

    v_effective_package := v_requested_package;
    if v_requested_package = 'bulk' then
      v_quantity := coalesce(nullif(v_input ->> 'quantity', '')::integer, nullif(v_input ->> 'customQuantity', '')::integer, nullif(v_input ->> 'custom_quantity', '')::integer);
      if v_quantity = 1 then
        v_effective_package := 'buy_1';
      elsif v_quantity = 2 then
        v_effective_package := 'buy_2';
      end if;
    end if;

    select *
    into v_product
    from public.products
    where id = v_product_id;

    if not found then
      raise exception 'Product not found.';
    end if;

    if not v_product.track_inventory then
      raise exception 'Inventory tracking is disabled for this product.';
    end if;

    v_single_price := coalesce(v_product.default_physical_price, v_product.price_single, 0);

    if v_effective_package = 'buy_1' then
      v_quantity := 1;
      v_package_label := 'Buy 1';
      v_gross := v_single_price;
      v_discount := 0;
      v_final := v_single_price;
    elsif v_effective_package = 'buy_2' then
      v_quantity := 2;
      v_package_label := 'Buy 2';
      v_bundle_price := coalesce(v_product.price_bundle, v_single_price * 2);
      v_gross := v_single_price * 2;
      v_final := v_bundle_price;
      v_discount := greatest(v_gross - v_final, 0);
    elsif v_effective_package = 'bulk' then
      if not v_product.bulk_enabled then
        raise exception 'Bulk pricing is not enabled for this product.';
      end if;

      v_quantity := coalesce(nullif(v_input ->> 'quantity', '')::integer, nullif(v_input ->> 'customQuantity', '')::integer, nullif(v_input ->> 'custom_quantity', '')::integer);
      if v_quantity is null or v_quantity <= 0 then
        raise exception 'Bulk quantity must be a positive whole number.';
      end if;

      if v_quantity < v_product.bulk_tier_1_min then
        raise exception 'Bulk pricing starts at 10 units.';
      end if;

      v_gross := v_single_price * v_quantity;
      v_package_label := 'Bulk / Reseller';

      if v_quantity >= v_product.bulk_tier_2_min then
        v_bulk_unit_price := v_product.bulk_tier_2_unit_price;
        v_pricing_tier_label := concat(v_product.bulk_tier_2_min, '+ Cards');
      elsif v_quantity between v_product.bulk_tier_1_min and v_product.bulk_tier_1_max then
        v_bulk_unit_price := v_product.bulk_tier_1_unit_price;
        v_pricing_tier_label := concat(v_product.bulk_tier_1_min, '-', v_product.bulk_tier_1_max, ' Cards');
      else
        raise exception 'Bulk pricing starts at 10 units.';
      end if;

      if v_bulk_unit_price is null then
        raise exception 'Bulk pricing is not fully configured for this product.';
      end if;

      v_final := v_quantity * v_bulk_unit_price;
      v_discount := greatest(v_gross - v_final, 0);
    else
      v_quantity := coalesce(nullif(v_input ->> 'quantity', '')::integer, nullif(v_input ->> 'customQuantity', '')::integer, nullif(v_input ->> 'custom_quantity', '')::integer);
      if v_quantity is null or v_quantity <= 0 then
        raise exception 'Custom quantity must be a positive whole number.';
      end if;

      v_final := coalesce(nullif(v_input ->> 'customAmount', '')::numeric, nullif(v_input ->> 'custom_amount', '')::numeric);
      if v_final is null or v_final < 0 then
        raise exception 'Custom amount must be zero or greater.';
      end if;

      v_package_label := 'Custom';
      v_gross := v_single_price * v_quantity;
      v_discount := greatest(v_gross - v_final, 0);
    end if;

    v_count := v_count + 1;
    v_total_gross := v_total_gross + v_gross;
    v_total_discount := v_total_discount + v_discount;
    v_total_final := v_total_final + v_final;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'productId', v_product.id,
      'productName', v_product.name,
      'sku', v_product.sku,
      'packageType', v_effective_package,
      'packageLabel', v_package_label,
      'quantity', v_quantity,
      'regularUnitPrice', v_single_price,
      'bulkUnitPrice', v_bulk_unit_price,
      'pricingTierLabel', v_pricing_tier_label,
      'grossAmount', v_gross,
      'discountAmount', v_discount,
      'finalAmount', v_final,
      'unitCostSnapshot', v_product.current_unit_cost
    ));
  end loop;

  return jsonb_build_object(
    'items', v_items,
    'salePackageType', case when v_count > 1 then 'combo' else v_items #>> '{0,packageType}' end,
    'grossAmount', v_total_gross,
    'discountAmount', v_total_discount,
    'totalAmount', v_total_final
  );
end;
$$;
create or replace function public.lock_products_for_sale_items(p_items jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_product_id uuid;
begin
  for v_product_id in
    select distinct nullif(coalesce(value ->> 'productId', value ->> 'product_id'), '')::uuid
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb))
    where nullif(coalesce(value ->> 'productId', value ->> 'product_id'), '') is not null
    order by 1
  loop
    perform 1 from public.products where id = v_product_id for update;
  end loop;
end;
$$;
drop function if exists public.record_quick_physical_sale(uuid, text, integer, numeric, text, text, text, uuid, text, text, timestamptz, jsonb);
create or replace function public.record_quick_physical_sale(
  p_product_id uuid,
  p_package_type text,
  p_custom_quantity integer default null,
  p_custom_amount numeric default null,
  p_payment_method text default 'cash',
  p_reference_number text default null,
  p_notes text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null,
  p_sale_status text default 'completed',
  p_completed_at timestamptz default null,
  p_sale_expenses jsonb default '[]'::jsonb,
  p_sale_items jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_existing_sale public.sales%rowtype;
  v_existing_payment public.payments%rowtype;
  v_existing_item_count integer;
  v_duplicate_payment record;
  v_sale public.sales%rowtype;
  v_payment_method text;
  v_normalized_reference text;
  v_sale_status text;
  v_completed_at timestamptz;
  v_snapshot jsonb;
  v_item jsonb;
  v_payment_status text;
  v_request jsonb;
  v_items jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select * into v_actor from public.profiles where id = p_actor_profile_id and role = 'admin';
  if not found then raise exception 'Quick sale requires an admin profile.'; end if;

  v_payment_method := lower(btrim(coalesce(p_payment_method, 'cash')));
  if v_payment_method not in ('gcash', 'bank_transfer', 'cash', 'other') then raise exception 'Invalid payment method.'; end if;

  v_sale_status := lower(btrim(coalesce(p_sale_status, 'completed')));
  if v_sale_status not in ('pending', 'completed') then raise exception 'Invalid sale status.'; end if;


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
  v_completed_at := case when v_sale_status = 'completed' then coalesce(p_completed_at, now()) else null end;
  if v_completed_at is not null and v_completed_at > now() then raise exception 'Sold date and time cannot be in the future.'; end if;

  perform public.lock_products_for_sale_items(case when jsonb_array_length(coalesce(p_sale_items, '[]'::jsonb)) > 0 then p_sale_items else jsonb_build_array(jsonb_build_object('productId', p_product_id)) end);
  v_snapshot := public.quick_sale_items_snapshot(p_sale_items, p_product_id, p_package_type, p_custom_quantity, p_custom_amount);

  if v_payment_method in ('gcash', 'bank_transfer') and nullif(btrim(coalesce(p_reference_number, '')), '') is not null then
    v_normalized_reference := public.normalize_payment_reference(p_reference_number);
  end if;

  if v_payment_method in ('gcash', 'bank_transfer') and v_normalized_reference is not null then
    select s.sale_number into v_duplicate_payment
    from public.payments p join public.sales s on s.id = p.sale_id
    where p.payment_method = v_payment_method and p.normalized_reference_number = v_normalized_reference
    limit 1;
    if found then raise exception 'Payment reference already exists under Sale #%.' , v_duplicate_payment.sale_number; end if;
  end if;

  insert into public.sales (
    channel, handled_by_profile_id, status, package_type, gross_product_amount,
    discount_total, total_amount, notes, idempotency_key, completed_at
  )
  values (
    'physical', p_actor_profile_id, v_sale_status, v_snapshot ->> 'salePackageType',
    (v_snapshot ->> 'grossAmount')::numeric, (v_snapshot ->> 'discountAmount')::numeric,
    (v_snapshot ->> 'totalAmount')::numeric, nullif(btrim(coalesce(p_notes, '')), ''),
    nullif(btrim(coalesce(p_idempotency_key, '')), ''), v_completed_at
  )
  returning * into v_sale;
  update public.sales set request_fingerprint = v_request where id = v_sale.id;

  for v_item in select value from jsonb_array_elements(v_snapshot -> 'items')
  loop
    insert into public.sale_items (
      sale_id, product_id, product_name_snapshot, sku_snapshot, package_label, quantity,
      unit_regular_price, bulk_unit_price, pricing_tier_label, gross_amount,
      discount_amount, final_amount, unit_cost_snapshot
    )
    values (
      v_sale.id, (v_item ->> 'productId')::uuid, v_item ->> 'productName', v_item ->> 'sku',
      v_item ->> 'packageLabel', (v_item ->> 'quantity')::integer, (v_item ->> 'regularUnitPrice')::numeric,
      nullif(v_item ->> 'bulkUnitPrice', '')::numeric, v_item ->> 'pricingTierLabel',
      (v_item ->> 'grossAmount')::numeric, (v_item ->> 'discountAmount')::numeric,
      (v_item ->> 'finalAmount')::numeric, (v_item ->> 'unitCostSnapshot')::numeric
    );
  end loop;

  v_payment_status := case when v_sale_status = 'completed' then 'paid' else 'pending' end;
  insert into public.payments (
    sale_id, payment_method, amount_received, reference_number, normalized_reference_number,
    payment_status, verified_by_profile_id, verified_at
  )
  values (
    v_sale.id, v_payment_method, v_sale.total_amount, nullif(btrim(coalesce(p_reference_number, '')), ''),
    v_normalized_reference, v_payment_status,
    case when v_sale_status = 'completed' then p_actor_profile_id else null end,
    case when v_sale_status = 'completed' then now() else null end
  );

  perform public.replace_sale_expenses(v_sale.id, p_actor_profile_id, p_sale_expenses);
  if v_sale_status = 'completed' then
    perform public.commit_sale_inventory(v_sale.id, p_actor_profile_id, p_idempotency_key);
  end if;

  return public.sale_result_json(v_sale.id);
end;
$$;
create or replace function public.commit_sale_inventory(
  p_sale_id uuid,
  p_actor_profile_id uuid,
  p_idempotency_key text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sale public.sales%rowtype;
  v_requirement record;
  v_item public.sale_items%rowtype;
  v_product public.products%rowtype;
  v_previous integer;
  v_new integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select * into v_sale from public.sales where id = p_sale_id for update;
  if v_sale.deleted_at is not null then raise exception 'Deleted sale cannot be changed.'; end if;
  if not found then raise exception 'Sale not found.'; end if;

  if exists (select 1 from public.inventory_movements where related_sale_id = v_sale.id and movement_type = 'sale_commit') then
    return;
  end if;

  for v_requirement in
    select product_id, sum(quantity)::integer as quantity
    from public.sale_items
    where sale_id = v_sale.id
    group by product_id
    order by product_id
  loop
    select * into v_product from public.products where id = v_requirement.product_id for update;
    if not found then raise exception 'Product not found.'; end if;
    if not v_product.track_inventory then raise exception 'Inventory tracking is disabled for this product.'; end if;
    if v_product.current_stock < v_requirement.quantity then raise exception 'Insufficient stock for this sale.'; end if;
  end loop;

  for v_item in
    select * from public.sale_items where sale_id = v_sale.id order by product_id, created_at, id
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    v_previous := v_product.current_stock;
    v_new := v_previous - v_item.quantity;
    update public.products set current_stock = v_new where id = v_product.id;

    insert into public.inventory_movements (
      product_id, movement_type, quantity_change, previous_quantity, new_quantity,
      reason, notes, actor_profile_id, related_sale_id, reference_id, idempotency_key
    )
    values (
      v_product.id, 'sale_commit', -v_item.quantity, v_previous, v_new,
      'Quick physical sale', v_sale.notes, p_actor_profile_id, v_sale.id, v_sale.sale_number,
      case when p_idempotency_key is null then null else nullif(btrim(p_idempotency_key), '') || ':inventory:' || v_item.id::text end
    );
  end loop;
end;
$$;
create or replace function public.restore_sale_inventory(
  p_sale_id uuid,
  p_movement_type text,
  p_reason text,
  p_notes text,
  p_actor_profile_id uuid,
  p_idempotency_key text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_product public.products%rowtype;
  v_previous integer;
  v_new integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  if p_movement_type not in ('sale_cancel_restore', 'sale_delete_restore') then
    raise exception 'Invalid inventory restore type.';
  end if;

  select * into v_sale from public.sales where id = p_sale_id for update;
  if v_sale.deleted_at is not null then raise exception 'Deleted sale cannot be changed.'; end if;
  if not found then raise exception 'Sale not found.'; end if;

  if not exists (select 1 from public.inventory_movements where related_sale_id = v_sale.id and movement_type = 'sale_commit') then
    return;
  end if;

  if exists (select 1 from public.inventory_movements where related_sale_id = v_sale.id and movement_type in ('sale_cancel_restore', 'sale_delete_restore')) then
    return;
  end if;

  perform public.lock_products_for_sale_items((
    select coalesce(jsonb_agg(jsonb_build_object('productId', product_id)), '[]'::jsonb)
    from public.sale_items
    where sale_id = v_sale.id
  ));

  for v_item in
    select * from public.sale_items where sale_id = v_sale.id order by product_id, created_at, id
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    v_previous := v_product.current_stock;
    v_new := v_previous + v_item.quantity;
    update public.products set current_stock = v_new where id = v_product.id;

    insert into public.inventory_movements (
      product_id, movement_type, quantity_change, previous_quantity, new_quantity,
      reason, notes, actor_profile_id, related_sale_id, reference_id, idempotency_key
    )
    values (
      v_product.id, p_movement_type, v_item.quantity, v_previous, v_new,
      p_reason, nullif(btrim(coalesce(p_notes, '')), ''), p_actor_profile_id, v_sale.id, v_sale.sale_number,
      case when p_idempotency_key is null then null else nullif(btrim(p_idempotency_key), '') || ':inventory:' || v_item.id::text end
    );
  end loop;
end;
$$;
create or replace function public.complete_pending_quick_sale(
  p_sale_id uuid,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null,
  p_completed_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
  v_completed_at timestamptz := coalesce(p_completed_at, now());
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  if v_completed_at > now() then raise exception 'Sold date and time cannot be in the future.'; end if;
  select * into v_actor from public.profiles where id = p_actor_profile_id and role = 'admin';
  if not found then raise exception 'Sale completion requires an admin profile.'; end if;

  select * into v_sale from public.sales where id = p_sale_id for update;
  if v_sale.deleted_at is not null then raise exception 'Deleted sale cannot be changed.'; end if;
  if not found then raise exception 'Sale not found.'; end if;
  if v_sale.status = 'cancelled' then raise exception 'Cancelled sales cannot be marked sold.'; end if;
  if v_sale.status = 'completed' then return public.sale_result_json(v_sale.id); end if;

  perform public.commit_sale_inventory(v_sale.id, p_actor_profile_id, p_idempotency_key);

  update public.sales set status = 'completed', completed_at = v_completed_at where id = v_sale.id;
  update public.payments
  set payment_status = 'paid',
      amount_received = v_sale.total_amount,
      verified_by_profile_id = coalesce(verified_by_profile_id, p_actor_profile_id),
      verified_at = coalesce(verified_at, now())
  where sale_id = v_sale.id;

  return public.sale_result_json(v_sale.id);
end;
$$;
create or replace function public.cancel_quick_sale(
  p_sale_id uuid,
  p_reason text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select * into v_actor from public.profiles where id = p_actor_profile_id and role = 'admin';
  if not found then raise exception 'Sale cancellation requires an admin profile.'; end if;

  select * into v_sale from public.sales where id = p_sale_id for update;
  if v_sale.deleted_at is not null then raise exception 'Deleted sale cannot be changed.'; end if;
  if not found then raise exception 'Sale not found.'; end if;
  if v_sale.status = 'cancelled' then return public.sale_result_json(v_sale.id); end if;

  if v_sale.status = 'completed' then
    perform public.restore_sale_inventory(v_sale.id, 'sale_cancel_restore', 'Sale cancellation', p_reason, p_actor_profile_id, p_idempotency_key);
  end if;

  update public.sales
  set status = 'cancelled',
      cancelled_at = now(),
      cancelled_by_profile_id = p_actor_profile_id,
      cancellation_reason = nullif(btrim(coalesce(p_reason, '')), '')
  where id = v_sale.id;

  return public.sale_result_json(v_sale.id);
end;
$$;
drop function if exists public.update_quick_sale(uuid, uuid, text, integer, numeric, text, text, text, uuid, text, timestamptz, jsonb);
create or replace function public.update_quick_sale(
  p_sale_id uuid,
  p_product_id uuid default null,
  p_package_type text default null,
  p_custom_quantity integer default null,
  p_custom_amount numeric default null,
  p_payment_method text default null,
  p_reference_number text default null,
  p_notes text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null,
  p_completed_at timestamptz default null,
  p_sale_expenses jsonb default '[]'::jsonb,
  p_sale_items jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
  v_payment public.payments%rowtype;
  v_duplicate_payment record;
  v_payment_method text;
  v_normalized_reference text;
  v_snapshot jsonb;
  v_item jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select * into v_actor from public.profiles where id = p_actor_profile_id and role = 'admin';
  if not found then raise exception 'Sale update requires an admin profile.'; end if;

  select * into v_sale from public.sales where id = p_sale_id for update;
  if not found then raise exception 'Sale not found.'; end if;
  if v_sale.deleted_at is not null then raise exception 'Deleted sales cannot be edited.'; end if;

  select * into v_payment from public.payments where sale_id = v_sale.id limit 1;
  if not found then raise exception 'Payment not found.'; end if;

  v_payment_method := lower(btrim(coalesce(p_payment_method, v_payment.payment_method)));
  if v_payment_method not in ('gcash', 'bank_transfer', 'cash', 'other') then raise exception 'Invalid payment method.'; end if;

  if v_payment_method in ('gcash', 'bank_transfer') and nullif(btrim(coalesce(p_reference_number, '')), '') is not null then
    v_normalized_reference := public.normalize_payment_reference(p_reference_number);
    select s.sale_number into v_duplicate_payment
    from public.payments p join public.sales s on s.id = p.sale_id
    where p.payment_method = v_payment_method
      and p.normalized_reference_number = v_normalized_reference
      and p.id <> v_payment.id
    limit 1;
    if found then raise exception 'Payment reference already exists under Sale #%.' , v_duplicate_payment.sale_number; end if;
  end if;

  if v_sale.status = 'pending' then
    perform public.lock_products_for_sale_items(case when jsonb_array_length(coalesce(p_sale_items, '[]'::jsonb)) > 0 then p_sale_items else jsonb_build_array(jsonb_build_object('productId', p_product_id)) end);
    v_snapshot := public.quick_sale_items_snapshot(p_sale_items, p_product_id, p_package_type, p_custom_quantity, p_custom_amount);

    delete from public.sale_items where sale_id = v_sale.id;
    for v_item in select value from jsonb_array_elements(v_snapshot -> 'items')
    loop
      insert into public.sale_items (
        sale_id, product_id, product_name_snapshot, sku_snapshot, package_label, quantity,
        unit_regular_price, bulk_unit_price, pricing_tier_label, gross_amount,
        discount_amount, final_amount, unit_cost_snapshot
      )
      values (
        v_sale.id, (v_item ->> 'productId')::uuid, v_item ->> 'productName', v_item ->> 'sku',
        v_item ->> 'packageLabel', (v_item ->> 'quantity')::integer, (v_item ->> 'regularUnitPrice')::numeric,
        nullif(v_item ->> 'bulkUnitPrice', '')::numeric, v_item ->> 'pricingTierLabel',
        (v_item ->> 'grossAmount')::numeric, (v_item ->> 'discountAmount')::numeric,
        (v_item ->> 'finalAmount')::numeric, (v_item ->> 'unitCostSnapshot')::numeric
      );
    end loop;

    update public.sales
    set package_type = v_snapshot ->> 'salePackageType',
        gross_product_amount = (v_snapshot ->> 'grossAmount')::numeric,
        discount_total = (v_snapshot ->> 'discountAmount')::numeric,
        total_amount = (v_snapshot ->> 'totalAmount')::numeric,
        completed_at = null,
        notes = nullif(btrim(coalesce(p_notes, '')), '')
    where id = v_sale.id;

    update public.payments
    set payment_method = v_payment_method,
        amount_received = (v_snapshot ->> 'totalAmount')::numeric,
        reference_number = nullif(btrim(coalesce(p_reference_number, '')), ''),
        normalized_reference_number = v_normalized_reference,
        payment_status = 'pending',
        verified_by_profile_id = null,
        verified_at = null
    where id = v_payment.id;
  elsif v_sale.status = 'completed' then
    if p_completed_at is not null and p_completed_at > now() then raise exception 'Sold date and time cannot be in the future.'; end if;
    update public.sales set completed_at = coalesce(p_completed_at, completed_at), notes = nullif(btrim(coalesce(p_notes, '')), '') where id = v_sale.id;
    update public.payments
    set payment_method = v_payment_method,
        reference_number = nullif(btrim(coalesce(p_reference_number, '')), ''),
        normalized_reference_number = v_normalized_reference
    where id = v_payment.id;
  elsif v_sale.status = 'cancelled' then
    update public.sales set notes = nullif(btrim(coalesce(p_notes, '')), '') where id = v_sale.id;
  else
    raise exception 'Invalid sale status.';
  end if;

  if v_sale.status <> 'cancelled' then
    perform public.replace_sale_expenses(v_sale.id, p_actor_profile_id, p_sale_expenses);
  end if;

  return public.sale_result_json(v_sale.id);
end;
$$;
create or replace function public.soft_delete_quick_sale(
  p_sale_id uuid,
  p_reason text default null,
  p_actor_profile_id uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select * into v_actor from public.profiles where id = p_actor_profile_id and role = 'admin';
  if not found then raise exception 'Sale deletion requires an admin profile.'; end if;

  select * into v_sale from public.sales where id = p_sale_id for update;
  if not found then raise exception 'Sale not found.'; end if;
  if v_sale.deleted_at is not null then return public.sale_result_json(v_sale.id); end if;

  if v_sale.status = 'completed' then
    perform public.restore_sale_inventory(v_sale.id, 'sale_delete_restore', 'Sale soft delete', p_reason, p_actor_profile_id, p_idempotency_key);
  end if;

  update public.sales
  set deleted_at = now(),
      deleted_by_profile_id = p_actor_profile_id,
      delete_reason = nullif(btrim(coalesce(p_reason, '')), '')
  where id = v_sale.id;

  return public.sale_result_json(v_sale.id);
end;
$$;
create or replace function public.sale_result_json(p_sale_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with sale_items_json as (
    select
      si.sale_id,
      jsonb_agg(
        jsonb_build_object(
          'productId', si.product_id,
          'productName', si.product_name_snapshot,
          'sku', si.sku_snapshot,
          'packageLabel', si.package_label,
          'pricingTierLabel', si.pricing_tier_label,
          'quantity', si.quantity,
          'regularUnitPrice', si.unit_regular_price,
          'bulkUnitPrice', si.bulk_unit_price,
          'grossAmount', si.gross_amount,
          'discountAmount', si.discount_amount,
          'finalAmount', si.final_amount,
          'unitCostSnapshot', si.unit_cost_snapshot
        )
        order by si.created_at asc, si.id asc
      ) as items
    from public.sale_items si
    where si.sale_id = p_sale_id
    group by si.sale_id
  ),
  first_item as (
    select *
    from public.sale_items
    where sale_id = p_sale_id
    order by created_at asc, id asc
    limit 1
  ),
  expense_summary as (
    select
      coalesce(sum(expense.amount), 0) as total_direct_deductions,
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', expense.id,
            'sale_id', expense.sale_id,
            'expense_type', expense.expense_type,
            'amount', expense.amount,
            'description', expense.description,
            'created_by_profile_id', expense.created_by_profile_id,
            'created_at', expense.created_at
          )
          order by expense.created_at asc
        ) filter (where expense.id is not null),
        '[]'::jsonb
      ) as expenses
    from public.sale_expenses expense
    where expense.sale_id = p_sale_id
  )
  select jsonb_build_object(
    'saleId', s.id,
    'saleNumber', s.sale_number,
    'status', s.status,
    'items', coalesce(sij.items, '[]'::jsonb),
    'productId', fi.product_id,
    'productName', case
      when jsonb_array_length(coalesce(sij.items, '[]'::jsonb)) > 1 then 'Combo sale'
      else fi.product_name_snapshot
    end,
    'packageLabel', case when s.package_type = 'combo' then 'Combo' else fi.package_label end,
    'pricingTierLabel', fi.pricing_tier_label,
    'quantity', coalesce((select sum((item ->> 'quantity')::integer) from jsonb_array_elements(coalesce(sij.items, '[]'::jsonb)) item), 0),
    'regularUnitPrice', fi.unit_regular_price,
    'bulkUnitPrice', fi.bulk_unit_price,
    'grossAmount', s.gross_product_amount,
    'discountAmount', s.discount_total,
    'finalAmount', s.total_amount,
    'unitCostSnapshot', fi.unit_cost_snapshot,
    'paymentMethod', p.payment_method,
    'paymentReference', p.reference_number,
    'previousStock', im.previous_quantity,
    'newStock', im.new_quantity,
    'movementId', im.id,
    'totalDirectDeductions', expense_summary.total_direct_deductions,
    'netAfterDeductions', s.total_amount - expense_summary.total_direct_deductions,
    'expenses', expense_summary.expenses,
    'createdAt', s.created_at,
    'completedAt', s.completed_at
  )
  from public.sales s
  left join first_item fi on fi.sale_id = s.id
  left join sale_items_json sij on sij.sale_id = s.id
  join public.payments p on p.sale_id = s.id
  left join lateral (
    select *
    from public.inventory_movements movement
    where movement.related_sale_id = s.id
      and movement.movement_type in ('sale_commit', 'sale_cancel_restore', 'sale_delete_restore')
    order by movement.created_at desc
    limit 1
  ) im on true
  left join expense_summary on true
  where s.id = p_sale_id
  limit 1;
$$;

-- Source: 202609060002_mix_match_bundle_pricing.sql
alter table public.products
add column if not exists mix_match_bundle_enabled boolean not null default false,
add column if not exists mix_match_bundle_group text,
add column if not exists mix_match_bundle_size integer not null default 2,
add column if not exists mix_match_bundle_price numeric(10,2);
alter table public.products
drop constraint if exists products_mix_match_bundle_group_check,
add constraint products_mix_match_bundle_group_check check (
  mix_match_bundle_group is null or btrim(mix_match_bundle_group) <> ''
);
alter table public.products
drop constraint if exists products_mix_match_bundle_size_check,
add constraint products_mix_match_bundle_size_check check (mix_match_bundle_size >= 2);
alter table public.products
drop constraint if exists products_mix_match_bundle_price_check,
add constraint products_mix_match_bundle_price_check check (
  mix_match_bundle_price is null or mix_match_bundle_price >= 0
);
alter table public.products
drop constraint if exists products_mix_match_bundle_enabled_check,
add constraint products_mix_match_bundle_enabled_check check (
  not mix_match_bundle_enabled
  or (mix_match_bundle_group is not null and mix_match_bundle_price is not null)
);
create or replace function public.quick_sale_items_snapshot(
  p_sale_items jsonb default '[]'::jsonb,
  p_product_id uuid default null,
  p_package_type text default 'buy_1',
  p_custom_quantity integer default null,
  p_custom_amount numeric default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_items_input jsonb;
  v_input jsonb;
  v_product public.products%rowtype;
  v_product_id uuid;
  v_requested_package text;
  v_effective_package text;
  v_quantity integer;
  v_single_price numeric(10,2);
  v_bundle_price numeric(10,2);
  v_bulk_unit_price numeric(10,2);
  v_gross numeric(10,2);
  v_discount numeric(10,2);
  v_final numeric(10,2);
  v_package_label text;
  v_pricing_tier_label text;
  v_items jsonb := '[]'::jsonb;
  v_count integer := 0;
  v_total_gross numeric(10,2) := 0;
  v_total_discount numeric(10,2) := 0;
  v_total_final numeric(10,2) := 0;
  v_mix_match_candidate boolean := true;
  v_mix_match_group text := null;
  v_mix_match_price numeric(10,2) := null;
  v_mix_match_discount numeric(10,2);
  v_allocated_discount numeric(10,2) := 0;
  v_allocated_final numeric(10,2) := 0;
  v_repriced_items jsonb := '[]'::jsonb;
  v_item jsonb;
  v_item_discount numeric(10,2);
  v_item_final numeric(10,2);
  v_index integer := 0;
begin
  if p_sale_items is not null and jsonb_typeof(p_sale_items) <> 'array' then
    raise exception 'Sale items must be an array.';
  end if;

  v_items_input := coalesce(p_sale_items, '[]'::jsonb);
  if jsonb_array_length(v_items_input) = 0 then
    if p_product_id is null then
      raise exception 'Product is required.';
    end if;

    v_items_input := jsonb_build_array(jsonb_build_object(
      'productId', p_product_id,
      'packageType', p_package_type,
      'quantity', p_custom_quantity,
      'customAmount', p_custom_amount
    ));
  end if;

  if jsonb_array_length(v_items_input) = 0 then
    raise exception 'At least one sale item is required.';
  end if;

  for v_input in select value from jsonb_array_elements(v_items_input)
  loop
    v_product_id := nullif(coalesce(v_input ->> 'productId', v_input ->> 'product_id', ''), '')::uuid;
    v_requested_package := lower(btrim(coalesce(v_input ->> 'packageType', v_input ->> 'package_type', 'buy_1')));
    v_bulk_unit_price := null;
    v_pricing_tier_label := null;

    if v_product_id is null then
      raise exception 'Product is required for every sale item.';
    end if;

    if v_requested_package not in ('buy_1', 'buy_2', 'bulk', 'custom') then
      raise exception 'Invalid sale package.';
    end if;

    v_effective_package := v_requested_package;
    if v_requested_package = 'bulk' then
      v_quantity := coalesce(nullif(v_input ->> 'quantity', '')::integer, nullif(v_input ->> 'customQuantity', '')::integer, nullif(v_input ->> 'custom_quantity', '')::integer);
      if v_quantity = 1 then
        v_effective_package := 'buy_1';
      elsif v_quantity = 2 then
        v_effective_package := 'buy_2';
      end if;
    end if;

    select *
    into v_product
    from public.products
    where id = v_product_id;

    if not found then
      raise exception 'Product not found.';
    end if;

    if not v_product.track_inventory then
      raise exception 'Inventory tracking is disabled for this product.';
    end if;

    v_single_price := coalesce(v_product.default_physical_price, v_product.price_single, 0);

    if v_effective_package = 'buy_1' then
      v_quantity := 1;
      v_package_label := 'Buy 1';
      v_gross := v_single_price;
      v_discount := 0;
      v_final := v_single_price;
    elsif v_effective_package = 'buy_2' then
      v_quantity := 2;
      v_package_label := 'Buy 2';
      v_bundle_price := coalesce(v_product.price_bundle, v_single_price * 2);
      v_gross := v_single_price * 2;
      v_final := v_bundle_price;
      v_discount := greatest(v_gross - v_final, 0);
    elsif v_effective_package = 'bulk' then
      if not v_product.bulk_enabled then
        raise exception 'Bulk pricing is not enabled for this product.';
      end if;

      v_quantity := coalesce(nullif(v_input ->> 'quantity', '')::integer, nullif(v_input ->> 'customQuantity', '')::integer, nullif(v_input ->> 'custom_quantity', '')::integer);
      if v_quantity is null or v_quantity <= 0 then
        raise exception 'Bulk quantity must be a positive whole number.';
      end if;

      if v_quantity < v_product.bulk_tier_1_min then
        raise exception 'Bulk pricing starts at 10 units.';
      end if;

      v_gross := v_single_price * v_quantity;
      v_package_label := 'Bulk / Reseller';

      if v_quantity >= v_product.bulk_tier_2_min then
        v_bulk_unit_price := v_product.bulk_tier_2_unit_price;
        v_pricing_tier_label := concat(v_product.bulk_tier_2_min, '+ Cards');
      elsif v_quantity between v_product.bulk_tier_1_min and v_product.bulk_tier_1_max then
        v_bulk_unit_price := v_product.bulk_tier_1_unit_price;
        v_pricing_tier_label := concat(v_product.bulk_tier_1_min, '-', v_product.bulk_tier_1_max, ' Cards');
      else
        raise exception 'Bulk pricing starts at 10 units.';
      end if;

      if v_bulk_unit_price is null then
        raise exception 'Bulk pricing is not fully configured for this product.';
      end if;

      v_final := v_quantity * v_bulk_unit_price;
      v_discount := greatest(v_gross - v_final, 0);
    else
      v_quantity := coalesce(nullif(v_input ->> 'quantity', '')::integer, nullif(v_input ->> 'customQuantity', '')::integer, nullif(v_input ->> 'custom_quantity', '')::integer);
      if v_quantity is null or v_quantity <= 0 then
        raise exception 'Custom quantity must be a positive whole number.';
      end if;

      v_final := coalesce(nullif(v_input ->> 'customAmount', '')::numeric, nullif(v_input ->> 'custom_amount', '')::numeric);
      if v_final is null or v_final < 0 then
        raise exception 'Custom amount must be zero or greater.';
      end if;

      v_package_label := 'Custom';
      v_gross := v_single_price * v_quantity;
      v_discount := greatest(v_gross - v_final, 0);
    end if;

    if not (
      v_effective_package = 'buy_1'
      and v_quantity = 1
      and v_product.mix_match_bundle_enabled
      and v_product.mix_match_bundle_size = 2
      and v_product.mix_match_bundle_group is not null
      and v_product.mix_match_bundle_price is not null
    ) then
      v_mix_match_candidate := false;
    elsif v_mix_match_group is null then
      v_mix_match_group := v_product.mix_match_bundle_group;
      v_mix_match_price := v_product.mix_match_bundle_price;
    elsif v_mix_match_group <> v_product.mix_match_bundle_group
      or v_mix_match_price is distinct from v_product.mix_match_bundle_price then
      v_mix_match_candidate := false;
    end if;

    v_count := v_count + 1;
    v_total_gross := v_total_gross + v_gross;
    v_total_discount := v_total_discount + v_discount;
    v_total_final := v_total_final + v_final;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'productId', v_product.id,
      'productName', v_product.name,
      'sku', v_product.sku,
      'packageType', v_effective_package,
      'packageLabel', v_package_label,
      'quantity', v_quantity,
      'regularUnitPrice', v_single_price,
      'bulkUnitPrice', v_bulk_unit_price,
      'pricingTierLabel', v_pricing_tier_label,
      'grossAmount', v_gross,
      'discountAmount', v_discount,
      'finalAmount', v_final,
      'unitCostSnapshot', v_product.current_unit_cost
    ));
  end loop;

  if v_count = 2 and v_mix_match_candidate and v_mix_match_price is not null and v_mix_match_price < v_total_final then
    v_mix_match_discount := v_total_final - v_mix_match_price;

    for v_item in select value from jsonb_array_elements(v_items)
    loop
      v_index := v_index + 1;
      if v_index = v_count then
        v_item_discount := v_mix_match_discount - v_allocated_discount;
        v_item_final := v_mix_match_price - v_allocated_final;
      else
        v_item_discount := round(v_mix_match_discount * ((v_item ->> 'grossAmount')::numeric / v_total_final), 2);
        v_item_final := (v_item ->> 'grossAmount')::numeric - v_item_discount;
      end if;

      v_allocated_discount := v_allocated_discount + v_item_discount;
      v_allocated_final := v_allocated_final + v_item_final;
      v_repriced_items := v_repriced_items || jsonb_build_array(
        jsonb_set(
          jsonb_set(
            jsonb_set(
              jsonb_set(v_item, '{packageLabel}', to_jsonb('Mix & Match'::text)),
              '{pricingTierLabel}', to_jsonb('2 Standard NFC Cards'::text)
            ),
            '{discountAmount}', to_jsonb(v_item_discount)
          ),
          '{finalAmount}', to_jsonb(v_item_final)
        )
      );
    end loop;

    v_items := v_repriced_items;
    v_total_discount := v_mix_match_discount;
    v_total_final := v_mix_match_price;
  end if;

  return jsonb_build_object(
    'items', v_items,
    'salePackageType', case when v_count > 1 then 'combo' else v_items #>> '{0,packageType}' end,
    'grossAmount', v_total_gross,
    'discountAmount', v_total_discount,
    'totalAmount', v_total_final
  );
end;
$$;

-- Source: 202609130001_sale_locations_public_map.sql
create table if not exists public.sale_locations (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete restrict,
  city_name text not null,
  province_name text,
  region_name text,
  city_latitude numeric(9, 6) not null,
  city_longitude numeric(9, 6) not null,
  show_on_public_map boolean not null default true,
  created_by_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sale_locations_sale_id_unique unique (sale_id),
  constraint sale_locations_city_check check (length(btrim(city_name)) > 0),
  constraint sale_locations_philippines_bounds_check check (
    city_latitude between 4 and 22
    and city_longitude between 116 and 127
  )
);
drop trigger if exists sale_locations_set_updated_at on public.sale_locations;
create trigger sale_locations_set_updated_at
before update on public.sale_locations
for each row execute function public.set_updated_at();
create index if not exists sale_locations_public_map_idx
on public.sale_locations(show_on_public_map, city_name, province_name)
where show_on_public_map = true;
create index if not exists sale_locations_sale_id_idx
on public.sale_locations(sale_id);
alter table public.sale_locations enable row level security;
create or replace function public.get_public_sale_city_markers()
returns table (
  city_name text,
  province_name text,
  region_name text,
  city_latitude numeric,
  city_longitude numeric,
  sales_count bigint,
  units_sold bigint
)
language sql
security definer
set search_path = public, pg_temp
stable
as $$
  with completed_sales as (
    select
      s.id,
      loc.city_name,
      loc.province_name,
      loc.region_name,
      loc.city_latitude,
      loc.city_longitude
    from public.sale_locations loc
    join public.sales s on s.id = loc.sale_id
    where loc.show_on_public_map = true
      and s.status = 'completed'
      and s.deleted_at is null
      and loc.city_latitude is not null
      and loc.city_longitude is not null
  ),
  sale_units as (
    select
      cs.id,
      cs.city_name,
      cs.province_name,
      cs.region_name,
      cs.city_latitude,
      cs.city_longitude,
      coalesce(sum(si.quantity), 0)::bigint as sale_units_sold
    from completed_sales cs
    left join public.sale_items si on si.sale_id = cs.id
    group by
      cs.id,
      cs.city_name,
      cs.province_name,
      cs.region_name,
      cs.city_latitude,
      cs.city_longitude
  )
  select
    su.city_name,
    su.province_name,
    su.region_name,
    su.city_latitude,
    su.city_longitude,
    count(*)::bigint as sales_count,
    sum(su.sale_units_sold)::bigint as units_sold
  from sale_units su
  group by
    su.city_name,
    su.province_name,
    su.region_name,
    su.city_latitude,
    su.city_longitude
  order by sales_count desc, city_name asc;
$$;

-- Source: 202609130002_manual_public_map_locations.sql
create table if not exists public.public_map_locations (
  id uuid primary key default gen_random_uuid(),
  city_name text not null,
  province_name text,
  region_name text,
  city_latitude numeric(9, 6) not null,
  city_longitude numeric(9, 6) not null,
  city_provider_id text not null,
  display_count integer not null default 1,
  is_visible boolean not null default true,
  notes text,
  created_by_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint public_map_locations_city_check check (length(btrim(city_name)) > 0),
  constraint public_map_locations_provider_check check (length(btrim(city_provider_id)) > 0),
  constraint public_map_locations_display_count_check check (display_count >= 0),
  constraint public_map_locations_philippines_bounds_check check (
    city_latitude between 4 and 22
    and city_longitude between 116 and 127
  )
);
drop trigger if exists public_map_locations_set_updated_at on public.public_map_locations;
create trigger public_map_locations_set_updated_at
before update on public.public_map_locations
for each row execute function public.set_updated_at();
create unique index if not exists public_map_locations_provider_unique_idx
on public.public_map_locations(city_provider_id);
create unique index if not exists public_map_locations_city_unique_idx
on public.public_map_locations(lower(city_name), lower(coalesce(province_name, '')));
create index if not exists public_map_locations_visible_idx
on public.public_map_locations(is_visible, city_name)
where is_visible = true;
alter table public.public_map_locations enable row level security;

-- Source: 202609180001_reset_sales_data.sql
alter table public.inventory_movements
drop constraint if exists inventory_movements_type_check,
add constraint inventory_movements_type_check check (
  movement_type in (
    'initial_stock',
    'restock',
    'manual_adjustment',
    'damage',
    'lost',
    'promotional_giveaway',
    'sample_unit',
    'inventory_correction',
    'returned_item',
    'other',
    'sale_commit',
    'sale_cancel_restore',
    'sale_delete_restore',
    'sales_reset_restore',
    'refund_restore'
  )
);
alter table public.inventory_movements
drop constraint if exists inventory_movements_related_sale_id_fkey,
add constraint inventory_movements_related_sale_id_fkey
foreign key (related_sale_id) references public.sales(id) on delete set null;
create or replace function public.restore_sale_inventory(
  p_sale_id uuid,
  p_movement_type text,
  p_reason text,
  p_notes text,
  p_actor_profile_id uuid,
  p_idempotency_key text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_product public.products%rowtype;
  v_previous integer;
  v_new integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  if p_movement_type not in ('sale_cancel_restore', 'sale_delete_restore', 'sales_reset_restore') then
    raise exception 'Invalid inventory restore type.';
  end if;

  select * into v_sale from public.sales where id = p_sale_id for update;
  if v_sale.deleted_at is not null then raise exception 'Deleted sale cannot be changed.'; end if;
  if not found then raise exception 'Sale not found.'; end if;

  if not exists (
    select 1
    from public.inventory_movements
    where related_sale_id = v_sale.id
      and movement_type = 'sale_commit'
  ) then
    return;
  end if;

  if exists (
    select 1
    from public.inventory_movements
    where related_sale_id = v_sale.id
      and movement_type in ('sale_cancel_restore', 'sale_delete_restore', 'sales_reset_restore')
  ) then
    return;
  end if;

  perform public.lock_products_for_sale_items((
    select coalesce(jsonb_agg(jsonb_build_object('productId', product_id)), '[]'::jsonb)
    from public.sale_items
    where sale_id = v_sale.id
  ));

  for v_item in
    select * from public.sale_items where sale_id = v_sale.id order by product_id, created_at, id
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    if not found then raise exception 'Product not found.'; end if;

    v_previous := v_product.current_stock;
    v_new := v_previous + v_item.quantity;

    update public.products set current_stock = v_new where id = v_product.id;

    insert into public.inventory_movements (
      product_id, movement_type, quantity_change, previous_quantity, new_quantity,
      reason, notes, actor_profile_id, related_sale_id, reference_id, idempotency_key
    )
    values (
      v_product.id, p_movement_type, v_item.quantity, v_previous, v_new,
      p_reason, nullif(btrim(coalesce(p_notes, '')), ''), p_actor_profile_id, v_sale.id, v_sale.sale_number,
      case when p_idempotency_key is null then null else nullif(btrim(p_idempotency_key), '') || ':inventory:' || v_item.id::text end
    );
  end loop;
end;
$$;
create or replace function public.reset_all_sales_data(
  p_actor_profile_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
  v_reset_sales integer := 0;
  v_reset_sale_items integer := 0;
  v_reset_payments integer := 0;
  v_reset_sale_expenses integer := 0;
  v_reset_sale_locations integer := 0;
  v_restored_units integer := 0;
  v_restore_movements integer := 0;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select * into v_actor from public.profiles where id = p_actor_profile_id and role = 'admin';
  if not found then raise exception 'Sales reset requires an admin profile.'; end if;

  perform pg_advisory_xact_lock(hashtext('taptaptap_reset_all_sales_data'));

  select count(*) into v_reset_sales from public.sales;
  select count(*) into v_reset_sale_items from public.sale_items;
  select count(*) into v_reset_payments from public.payments;
  select count(*) into v_reset_sale_expenses from public.sale_expenses;
  select count(*) into v_reset_sale_locations from public.sale_locations;

  for v_sale in
    select s.*
    from public.sales s
    where exists (
      select 1
      from public.inventory_movements im
      where im.related_sale_id = s.id
        and im.movement_type = 'sale_commit'
    )
    and not exists (
      select 1
      from public.inventory_movements im
      where im.related_sale_id = s.id
        and im.movement_type in ('sale_cancel_restore', 'sale_delete_restore', 'sales_reset_restore')
    )
    order by s.created_at, s.id
    for update
  loop
    perform public.restore_sale_inventory(
      v_sale.id,
      'sales_reset_restore',
      'Sales data reset',
      'Inventory restored before resetting sales data.',
      p_actor_profile_id,
      'sales-reset:' || v_sale.id::text
    );
  end loop;

  select coalesce(sum(quantity_change), 0), count(*)
  into v_restored_units, v_restore_movements
  from public.inventory_movements
  where movement_type = 'sales_reset_restore'
    and actor_profile_id = p_actor_profile_id
    and created_at >= transaction_timestamp();

  delete from public.sale_expenses;
  delete from public.sale_locations;
  delete from public.payments;
  delete from public.sale_items;
  delete from public.sales;

  return jsonb_build_object(
    'ok', true,
    'resetSales', v_reset_sales,
    'resetSaleItems', v_reset_sale_items,
    'resetPayments', v_reset_payments,
    'resetSaleExpenses', v_reset_sale_expenses,
    'resetSaleLocations', v_reset_sale_locations,
    'restoredUnits', coalesce(v_restored_units, 0),
    'restoreMovements', coalesce(v_restore_movements, 0)
  );
end;
$$;

-- Source: 202609180002_fix_reset_sales_delete_where.sql
create or replace function public.reset_all_sales_data(
  p_actor_profile_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.profiles%rowtype;
  v_sale public.sales%rowtype;
  v_sale_ids uuid[] := array[]::uuid[];
  v_reset_sales integer := 0;
  v_reset_sale_items integer := 0;
  v_reset_payments integer := 0;
  v_reset_sale_expenses integer := 0;
  v_reset_sale_locations integer := 0;
  v_restored_units integer := 0;
  v_restore_movements integer := 0;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = p_actor_profile_id and user_id = auth.uid() and role = 'admin'
  ) then raise exception 'Verified admin identity required.'; end if;
  select * into v_actor from public.profiles where id = p_actor_profile_id and role = 'admin';
  if not found then raise exception 'Sales reset requires an admin profile.'; end if;

  perform pg_advisory_xact_lock(hashtext('taptaptap_reset_all_sales_data'));

  select coalesce(array_agg(id), array[]::uuid[]) into v_sale_ids from public.sales;

  v_reset_sales := cardinality(v_sale_ids);
  select count(*) into v_reset_sale_items from public.sale_items where sale_id = any(v_sale_ids);
  select count(*) into v_reset_payments from public.payments where sale_id = any(v_sale_ids);
  select count(*) into v_reset_sale_expenses from public.sale_expenses where sale_id = any(v_sale_ids);
  select count(*) into v_reset_sale_locations from public.sale_locations where sale_id = any(v_sale_ids);

  for v_sale in
    select s.*
    from public.sales s
    where s.id = any(v_sale_ids)
      and exists (
        select 1
        from public.inventory_movements im
        where im.related_sale_id = s.id
          and im.movement_type = 'sale_commit'
      )
      and not exists (
        select 1
        from public.inventory_movements im
        where im.related_sale_id = s.id
          and im.movement_type in ('sale_cancel_restore', 'sale_delete_restore', 'sales_reset_restore')
      )
    order by s.created_at, s.id
    for update
  loop
    perform public.restore_sale_inventory(
      v_sale.id,
      'sales_reset_restore',
      'Sales data reset',
      'Inventory restored before resetting sales data.',
      p_actor_profile_id,
      'sales-reset:' || v_sale.id::text
    );
  end loop;

  select coalesce(sum(quantity_change), 0), count(*)
  into v_restored_units, v_restore_movements
  from public.inventory_movements
  where movement_type = 'sales_reset_restore'
    and actor_profile_id = p_actor_profile_id
    and created_at >= transaction_timestamp();

  delete from public.sale_expenses
  where sale_id = any(v_sale_ids);

  delete from public.sale_locations
  where sale_id = any(v_sale_ids);

  delete from public.payments
  where sale_id = any(v_sale_ids);

  delete from public.sale_items
  where sale_id = any(v_sale_ids);

  delete from public.sales
  where id = any(v_sale_ids);

  return jsonb_build_object(
    'ok', true,
    'resetSales', v_reset_sales,
    'resetSaleItems', v_reset_sale_items,
    'resetPayments', v_reset_payments,
    'resetSaleExpenses', v_reset_sale_expenses,
    'resetSaleLocations', v_reset_sale_locations,
    'restoredUnits', coalesce(v_restored_units, 0),
    'restoreMovements', coalesce(v_restore_movements, 0)
  );
end;
$$;
ALTER TABLE public.sales ADD COLUMN request_fingerprint jsonb;
ALTER TABLE public.inventory_movements ADD COLUMN inventory_request_fingerprint jsonb;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
