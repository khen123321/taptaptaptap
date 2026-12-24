# Phase 2 review only

0001_baseline.candidate.sql is generated from the ordered repository migrations
by review-baseline.mjs. It is not approved, executed, or installed in the active
migration directory. sources.json records each statement's disposition, reason
and checksum. source-lock.json pins the 13 original input hashes; all matched
in this review. inventory.json tracks final schema-qualified table and function
signatures, including replacements and drops. Run
`node db/neon/review-baseline.mjs` to regenerate offline.
It is a fresh-database candidate, not an upgrade script for an existing database.

The candidate omits production seeds, Supabase storage setup, policies and grants.
It retains RLS on application tables, revokes public access and supplies fail-closed
auth.uid()/auth.role() placeholders. Actor-taking routines require a verified
subject matching the admin profile before returning results or mutating.
The placeholder always denies access. The profiles.user_id foreign key to auth.users
is intentionally removed pending an identity provider decision. No runtime role
or administrator is provisioned. Do not enable application access to this schema.

## Routine inventory

The earlier count of 15 excluded normalize_payment_reference and
replace_sale_expenses. There are 17 distinct names, not 17 guaranteed signatures.
The latter two are retained. The generated inventory contains 17 final public
signatures; the two auth placeholders are separate. Latest CREATE OR REPLACE
definitions occur in source order; inspect against the live catalog.
The reset function can physically delete sales data; restrict it to a separately
reviewed trusted operator. Review SECURITY DEFINER ownership and search paths.

## Relationships

```mermaid
erDiagram
  profiles ||--o{ sales : handles
  profiles ||--o{ inventory_movements : acts
  profiles ||--o{ inventory_receipts : receives
  profiles ||--o{ sale_expenses : creates
  products ||--o{ sale_items : snapshots
  products ||--o{ inventory_movements : tracks
  products ||--o{ inventory_receipts : receives
  products ||--o{ analytics_events : relates
  sales ||--o{ sale_items : contains
  sales ||--o{ payments : paid_by
  sales ||--o{ sale_expenses : deducts
  sales ||--o{ sale_locations : locates
  inventory_movements ||--o| inventory_receipts : receipt
  profiles ||--o{ public_map_locations : creates
```

## Unresolved decisions

- Choose identity provider, verified subject mapping, and session verification.
  Replace stub functions and restore identity integrity without changing profile IDs.
- Define separate least-privilege runtime and migration roles, reviewed policies,
  public projections and admin-only function execution. Do not grant PUBLIC access.
- Decide whether to retain product-images storage or copy objects to a new store.
- Compare actual schema, signatures, grants, sequence values and migration history
  with this candidate. Repository SQL is not proof of production state.

## Release and rollback

After approval, test on an empty isolated PostgreSQL 18 database with synthetic
fixtures, then rehearse a populated upgrade and concurrent stock operations.
Do not execute this candidate on production. Resolve all blockers first.
The versioned runner supplies a transaction and advisory lock; failed changes
must roll back together. After a successful release prefer a compatible app
rollback or a corrective migration. If writes occurred, freeze and reconcile
new sales and movements before restoring any backup.
