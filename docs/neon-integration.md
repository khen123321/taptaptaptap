# Staged Neon integration

## Auth identity proposal

The optional /admin/neon-preview page uses official server-side Neon Auth
sessions and the staged sign-in/out actions. The existing /admin/login and
provider remain unchanged. The separate /api/neon-auth handler permits only
session, token, email sign-in and sign-out endpoints.

The verifier requires EdDSA, expiration, subject, issuer and audience. Issuer
and audience are set to the configured base URL origin as requested; confirm
these claims against a real provider token before enabling. A mismatch denies
access. No token or credentials have been tested.

The proposed review/0002_identity_prerequisites.sql and
review/0003_auth_identity.sql are NOT approved migrations.
It introduces an explicit subject-to-existing-profile link and a private HMAC
key table. A server-only transaction helper signs the verified subject, expiry
and transaction ID. PostgreSQL verifies the MAC and current transaction ID;
arbitrary custom settings alone cannot forge identity. Settings are local to
the transaction, and a replay in another transaction fails. This assumes a
trusted app server and a protected signing key, not a compromised app server.

Before approval: provision NEON_DB_IDENTITY_SECRET (at least 32 random
characters) and the identical database key through a separate secure operator
process; do not put the key in SQL or source control. Verify pgcrypto exists
in public and the definer owner can read profiles despite RLS. Review definer
ownership, existing grants and role memberships. Link each Neon subject to
the correct existing profile manually; never promote by email. Review public
projections and admin table policies/grants separately. The proposal grants
only profile self-read and specified guarded RPC entry points, not broad table
access or reset/internal helpers. The staged services cannot work fully until
these gates are resolved. No SQL has been executed.

The active website still uses Supabase. No Neon connection, schema inspection,
migration execution or data transfer is performed by this change. The new
server-only modules are not wired to routes. Do not switch providers yet.

## Configuration and identity

Set NEON_DATABASE_URL to a least-privilege pooled Neon connection URL in the
server environment only. TLS certificate verification is enabled. Do not
use the owner connection for the website. One database is used for all
services. Never put the URL in NEXT_PUBLIC variables.

The staged JWT verifier requires NEON_AUTH_BASE_URL, NEON_AUTH_ISSUER,
NEON_AUTH_AUDIENCE and NEON_AUTH_JWKS_URL. Neon Auth (Better Auth) is the
selected provider. Obtain the actual issuer and audience from its documented
token configuration; do not infer them from the base URL. Confirm subject mapping to
profiles.user_id, and implement its login, logout, secure HttpOnly cookie
issuance, CSRF protection and session revocation before enabling it. The
__Host-ttt-session cookie must be issued over HTTPS with Secure and Path=/.
No passwords or tokens are stored by this adapter.

Database mutation routines require verified identity. The staged adapter does
not establish database identity: the reviewed baseline's auth.uid() stub
denies access. Agree on a trusted identity propagation mechanism and narrowly
scoped database grants before enabling writes. Never trust an actor ID alone.
Verify the deployed function definitions and permissions, especially internal
helpers and reset_all_sales_data, against the approved design.

## Existing data and migration history

applied-baseline.json records the reported baseline, not verified database
history. Its checksum is the local review candidate checksum only. Before
any future migration, compare the actual ttt_migrations.history name and
checksum and catalog with the approved artifact. Do not rerun or copy the
candidate into the executable migrations directory. The existing runner
requires a contiguous verified history; do not render a deployment until
the exact applied baseline artifact and checksum are reconciled. Future
changes must be additive numbered migrations starting at 0002.

## Images

Existing product image URLs remain unchanged, including Supabase Storage
URLs and local public assets. Choose whether to retain the existing bucket
or copy objects to an approved storage provider with equivalent access
controls. Inventory object keys and content types, verify copies and URL
mapping, and retain originals until rollback is no longer needed. Upload
and deletion routes still use Supabase Storage; no automatic copy occurs.

## Cutover gates

Review the staged SQL projections and RPC argument mappings against the
actual applied schema. Preserve decimal precision: pg returns numeric values
as strings by default. Adapt the staged results to existing typed view models
before replacing call sites. Connect identity, test authorization and
transactional operations on an explicitly approved isolated environment,
then plan a controlled cutover and rollback. No existing provider is removed.

## Supabase dependencies

- lib/supabase/* and proxy.ts: SSR cookies, session refresh and secret client.
- lib/admin-auth.ts and admin login/logout routes: password auth and profiles.
- lib/products.ts, lib/inventory.ts, lib/sales.ts: queries and RPCs.
- lib/map-locations.ts: public markers and admin CRUD.
- lib/analytics/admin.ts and analytics event route: reporting and ingestion.
- Admin product image routes: product-images bucket upload, URL and deletion.
