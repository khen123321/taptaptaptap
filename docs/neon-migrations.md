# Neon migration framework (offline preparation)

The active application still uses Supabase. Nothing in this directory connects
to a database or runs on application startup. The legacy migration directory
remains immutable. The example in the downloaded framework is not production SQL.

## Commands

Run from the repository root:

    node db/neon/candidate.mjs
    node db/neon/runner.mjs plan
    node db/neon/runner.mjs render
    node --test db/neon/runner.test.mjs db/neon/phase21.test.mjs

To regenerate the review-only candidate from the pinned local legacy inputs:

    node db/neon/review-baseline.mjs

This does not promote or execute SQL. See db/neon/review/phase21-notes.md
for security boundaries and deferred PostgreSQL checks.

Plan and render operate on local files only. Render emits a psql script to
stdout; it does not execute it. The migrations directory is intentionally empty
of SQL until a baseline is reviewed. Do not run generated SQL against production.
The generated script uses one transaction, a transaction-scoped advisory lock,
timeouts, persistent SHA-256 history and ordered version checks. It skips
already applied files and aborts on changed or missing history. SQL must be
transaction-compatible; review for transaction control and psql directives.
Operations such as CREATE INDEX CONCURRENTLY need a separately reviewed procedure.

## Future changes

Add a new numbered file (0001_name.sql, then 0002_name.sql). Never edit an
applied file. Review schema, privileges, security-definer search paths and
public projections. Add optional fields first, deploy compatible readers and
writers, backfill in bounded repeatable batches, then enforce requirements in a
later release. Retire old interfaces only after old application versions stop
using them. Test both old and new application versions against the new schema.
Use a dedicated migration owner, not the runtime role. Restrict history access.
The runner checks history drift, not arbitrary manual schema changes; compare
catalog definitions against the approved baseline before every release.

## Baseline review

The candidate inventory is generated from legacy source, not a runnable schema
or a verified production catalog. It includes 11 tables and 17 public routine
names. Review latest definitions and overloads in migration order, sequence
state, constraints, indexes, policies and grants. Supabase auth.users,
auth.uid(), anon, authenticated, service_role and storage.objects/buckets are
external dependencies. Resolve identity mapping and role design before writing
0001. Preserve profile IDs, sale numbers, timestamps, monetary snapshots,
inventory movements and product image URLs. Do not invent accounts or give the
public access to cost data.

## Release gates

1. Compare the live catalog and migration history using an authorized read-only
   inspection; obtain and rehearse a backup separately. No live access is
   performed by these tools.
2. Review a PostgreSQL 18 baseline with explicit grants and identity mapping.
   Test clean install and populated synthetic upgrade in an isolated database.
3. Exercise concurrent stock deductions, duplicate requests, cancellation,
   deletion, restocking, sale totals and Asia/Manila reporting boundaries.
   Verify anonymous access cannot read internal costs or mutate records.
4. Rehearse on an explicitly selected isolated Neon test branch only after
   approval. Verify storage and authentication separately.
5. Plan a write freeze, final reconciliation, rollback owner and recovery
   rehearsal. After new sales are accepted, reconcile them before any restore;
   a snapshot alone would lose new writes. Prefer corrective migrations or
   compatible application rollback.

The local unit tests verify the runner, not PostgreSQL transaction semantics,
real permissions or production business behavior. Those remain release blockers.
