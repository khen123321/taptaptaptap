# Neon migration handoff

0004 was applied by the approved product-catalog operator tool. 0005 is
prepared for separate approval and has not been applied. Do not run the
generic runner against production: it still requires the exact applied
0001-0003 artifacts and checksums to reconcile its history. Verify the
recorded 0004 checksum and actual production history before execution.
The old review-only map proposal (0004) and full cutover proposal (0005)
must not be executed; their numbering predates the applied product migration.

0005 grants admin-only reads, verified map editing, validated analytics
ingestion and public product-image reads with admin-only uploads. Inventory
and sales mutations use the six existing identity-checking RPCs. Sales reset
and internal helpers remain ungranted. It does not modify application rows or
the public map snapshot. Review existing policies and inherited privileges
before application; the migration aborts on several unsafe prerequisites.

## Historical baseline notes

The owner reports that baseline version 1 is already applied. See
../applied-baseline.json for the local review fingerprint, not a verified
database history checksum. Do not execute the candidate or insert history
records. Future approved migrations start at 0002 after read-only verification
of the actual history name and checksum and explicit approval.

No executable baseline is approved yet. Do not copy the Supabase migrations here:
they depend on auth.users, auth.uid(), storage and Supabase roles.
Use the offline candidate generator first. Review identity mapping, grants,
policies and live schema differences before introducing 0001_baseline.sql.
