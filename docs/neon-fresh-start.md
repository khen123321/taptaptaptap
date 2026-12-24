# Fresh start: local handoff

The homepage and public map endpoints use `data/taptaptap-map.json`, not sales
or a database. The capture has 51 visible pins and 231 businesses. These are
display counts, not sales or verified geographic coordinates. Preserve the
distinct Las Pinas City and Las Piñas City entries and M'Lang. The capture's
SVG coordinates are used directly in the original viewBox.

## Map handoff

The existing catalog, images, inventory and private admin paths are untouched.
The local public capture does not update when the existing admin map editor is
used. Do not switch the public reader until verified city centers and provider
IDs have been reviewed, round-tripped through the actual projection, and an
insert-only import has been separately approved. The capture alone cannot
justify latitude/longitude or an import. No historical sales or financial data
should be imported. Never turn display counts into sales.

`lib/neon/public-map.ts` is a staged server-only reader for the proposed
`db/neon/review/0004_public_map_read.sql` view. Neither is activated by the
homepage. Review the view owner, existing role grants and RLS in the target
before approving it. It exposes only visible rows and no private fields.
An empty Neon result must stay empty after cutover; do not fall back to the
capture. The existing admin editor still uses the current provider and needs
a separately approved cutover. No SQL has been applied here.

## Two new administrators

1. Obtain owner approval for exactly two intended people. Have each create
   their own Neon Auth account using the approved secure onboarding flow,
   set their own password and verify account ownership. Do not import old
   credentials or use email alone as authorization.
2. Independently verify each account's exact Neon Auth UUID and obtain
   explicit owner approval for both UUIDs and their corresponding people.
3. A trusted operator, after reviewing the target and existing profiles,
   inserts each new profile in a transaction with a new profile ID,
   `user_id` and `neon_subject` equal to that approved UUID, the verified
   email and role `admin`. Check the rows before committing. Do not promote
   the first signup automatically. Follow the existing first-admin procedure.
4. Verify both can sign in through the staged preview and an unlinked user
   cannot. Provider cutover is a separate approval.

No accounts, profiles, privileges, imports or migrations were created by this
local preparation. Do not run the previous migration/copy script.
