# Phase 3 offline test contract

The active Supabase application is unchanged. No database was contacted or SQL
executed during preparation. The reviewed signature list is independent of
generation: changes require explicit review, not automatic regeneration.

## Existing update semantics

The admin update route calls parseUpdateSaleForm, then updateQuickSale.
The form parser converts absent/null reference and notes fields to empty
strings and parses expenses into an array. The wrapper sends null for a
missing/null reference and [] for missing/null expenses. An explicit empty
reference remains empty until SQL normalizes it to null. For completed sales,
the current RPC writes the reference (so omission/null/empty can clear it)
and replaces expenses with the supplied array (omission via wrapper clears
them). A notes-only call is therefore NOT a PATCH. The UI submits hidden
deductions and its current payment fields; do not assume API callers do so.

Proposed opt-in v2 contract, subject to owner approval: distinguish key
presence from value. Omitted reference/expenses preserve existing values;
explicit null reference clears it; explicit [] clears expenses. Decide whether
null expenses should reject or clear (recommend reject). Reject ambiguous
empty reference or normalize it to an explicit clear, after owner review.
Keep v1 behavior until clients migrate. Test omitted, null, empty and populated
values independently, including notes-only completed edits. Do not change
revenue or inventory on such edits.

## Inventory retries

The candidate stores the original normalized request on the movement, not
current cost. Null receipt date means the original default is selected on
first execution; the fingerprint keeps null so a midnight retry is stable.
Keys are trimmed once, blank means no key. Identity is checked before
lookup, and a transaction advisory lock serializes requests. Historical
movements without fingerprints cannot be replayed. The same request may
replay after price/cost changes; changed actor, cost or other fields reject.

## Future test boundaries

Use a new temporary PostgreSQL 18 cluster owned by the harness, never an
existing database or network target. Base schema tests run as the temporary
owner. A separate test-only identity fixture supplies a session subject and
restricted role; it must never enter the candidate or production grants.
Run concurrency cases in independent sessions with a barrier. Test reset and
internal helper denial as the restricted role. No test role is provisioned
by the candidate. No production identity provider is selected.

For the additive v1-to-v2 exercise, preserve synthetic IDs, sale numbers,
payment and item amounts, stock, movements and history; compare before/after
and after replay. Reject changed checksums. Inject a failure within the
runner transaction and verify schema, data and history rollback together.
These are PostgreSQL release gates, not results of the offline checks.
