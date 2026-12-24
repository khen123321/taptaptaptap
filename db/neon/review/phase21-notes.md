# Phase 2.1: offline review, not approved

The approved migrations directory remains SQL-free. The candidate is generated
from the 13 pinned local inputs. No database state has been inspected. The
17 public routine signatures exclude the two auth stubs; the earlier count
of 15 omitted normalize_payment_reference and replace_sale_expenses.

## Security and retry boundaries

The auth stubs intentionally cannot authenticate anyone. Actor-taking routines
require a non-null verified subject matching the admin profile. This is a
design contract, not an identity provider. No runtime grants are provisioned.
Do not expose internal helpers, reset_all_sales_data, raw cost fields, or
unrestricted tables. Decide identity mapping, verified session transport,
separate role grants and public projections before any application integration.
Decide whether to retain existing image storage URLs or migrate objects with
an explicit URL mapping and rollback plan. No storage objects are copied.

Create-sale retries compare the saved original request, not current prices.
The key is serialized with a transaction advisory lock. Item order and other
request fields remain significant; the two product ID spellings normalize
to the same key. Historical rows without a fingerprint cannot safely replay:
reject rather than infer the original request. Preserve their financial data.
The fingerprint is not rewritten when a sale is edited.

## Update contract requiring owner review

The existing TypeScript update wrapper sends an empty expense array when
expenses are omitted; SQL replaces deductions with that array. It also sends
null for an omitted reference, and existing SQL can clear the reference.
Notes can likewise be cleared. This candidate preserves that replacement
contract; a PATCH-style preserve-on-omission contract requires an explicit
decision and coordinated caller/RPC changes. Test notes-only edits with full
existing payment and expense data. Do not silently reinterpret null.

## Deferred PostgreSQL 18 gates

The schema checks and authorized regression scripts are unexecuted. The latter
requires a future approved identity harness, synthetic fixtures and narrowly
scoped grants; no application role has access today. Add separate sessions
with a barrier for competing last-unit sales and simultaneous cancel/delete.
Check exact stock deltas, movement counts, payment and deduction rows, and
denied missing/mismatched identities and reset calls. Verify prices changed
between original request and retry in a separate committed fixture step.

For the populated v1-to-v2 test, first load synthetic v1 products, profiles,
sales, payments, receipts and ledger entries. Snapshot IDs, sale numbers,
prices, quantities, timestamps, stock and ledger history. Apply a future
additive v2 migration through the runner in an isolated database; compare
all snapshots and old/new reader behavior. Inject a failing statement before
commit and confirm schema, data and migration history all roll back. The
baseline is for a fresh database only; it is not a v1-to-v2 upgrade.
Production catalog parity, grants, concurrency and rollback remain unverified.
