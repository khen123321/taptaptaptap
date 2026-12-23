begin;
create table public.featured_businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null check (char_length(btrim(description)) between 1 and 600),
  location text not null check (char_length(btrim(location)) between 1 and 160),
  website_url text check (website_url ~* '^https?://[^[:space:]]+$'),
  logo_path text not null check (logo_path ~ '^featured/[0-9a-f-]{36}[.]webp$'),
  is_visible boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger featured_businesses_set_updated_at before update on public.featured_businesses
  for each row execute function public.set_updated_at();
alter table public.featured_businesses enable row level security;
revoke all on public.featured_businesses from public, anon, authenticated;
grant select on public.featured_businesses to anon, authenticated;
grant insert, update, delete on public.featured_businesses to authenticated;
grant all on public.featured_businesses to service_role;
create policy featured_public_read on public.featured_businesses for select
  to anon, authenticated using (is_visible);
create policy featured_admin_read on public.featured_businesses for select
  to authenticated using (public.is_admin());
create policy featured_admin_insert on public.featured_businesses for insert
  to authenticated with check (public.is_admin());
create policy featured_admin_update on public.featured_businesses for update
  to authenticated using (public.is_admin()) with check (public.is_admin());
create policy featured_admin_delete on public.featured_businesses for delete
  to authenticated using (public.is_admin());
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('featured-business-logos','featured-business-logos',true,1048576,array['image/webp']);
create policy featured_logo_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id='featured-business-logos' and public.is_admin());
create policy featured_logo_admin_update on storage.objects for update to authenticated
  using (bucket_id='featured-business-logos' and public.is_admin())
  with check (bucket_id='featured-business-logos' and public.is_admin());
create policy featured_logo_admin_delete on storage.objects for delete to authenticated
  using (bucket_id='featured-business-logos' and public.is_admin());
create policy featured_logo_admin_read on storage.objects for select to authenticated
  using (bucket_id='featured-business-logos' and public.is_admin());
commit;
