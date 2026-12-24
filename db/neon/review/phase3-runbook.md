# Phase 3: isolated PostgreSQL 18 test plan

Status: prepared offline, NOT executed. No baseline approval.

Run offline checks from the repository root:

    node db/neon/review-baseline.mjs
    node db/neon/candidate.mjs
    node --test db/neon/runner.test.mjs db/neon/phase21.test.mjs db/neon/phase3.test.mjs db/neon/phase3-contract.test.mjs

The independent reviewed-signatures.json is never overwritten by generation.
Review changes to it manually. All 13 source hashes are pinned in
source-lock.json. The generator refuses changed inputs.

Only after explicit approval, on a disposable machine with PostgreSQL 18
utilities installed, the proposed future command is:

    node db/neon/review/tests/local-harness.mjs --disposable-local-pg18

The harness initializes a fresh temporary cluster, uses only loopback and
explicit connection arguments, and does not accept a connection string.
It stops the cluster and removes its temporary directory on completion.
It uses trust authentication solely for this isolated test cluster. Review
the host security implications before running it. No production identity or
grants are implied. Test-only identity-fixture.sql replaces the deny stub
inside the disposable cluster only.

Base checks precede the separate restricted-role fixture. Committed price
change and replay are separate sessions. Concurrency uses independent psql
sessions and an advisory-lock barrier. The upgrade exercise uses a separate
fresh database, synthetic v1 data, additive v2, replay, checksum drift and
intentional failure. It compares snapshots and history after rollback.

These SQL and harness paths have not been tested against PostgreSQL. Review
them and resolve any execution failures on the disposable instance before
considering promotion. Never run the fixture against an existing database.

Remaining decisions: production identity verification and subject mapping,
least-privilege grants, public projections, image storage migration, and
whether to introduce an opt-in PATCH contract for omitted update fields.
See phase3-contract.md for the current behavior.
