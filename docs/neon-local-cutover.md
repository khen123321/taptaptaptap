# Local Neon cutover

The application now uses Neon for authentication, catalog, inventory, sales,
analytics and map administration. No production data or schema was changed.
Keep the existing Neon Auth identity mappings, signed transaction identity
secret and restricted database role configured server-side.

## Before deployment

1. Have the database owner compare the deployed schema and grants with
   `db/neon/review/0005_application_cutover_permissions.sql`, then approve and
   apply it using the versioned migration process. The application needs its
   published catalog view, RLS policies and image store. Verify the earlier
   identity migration is active. Do not grant the application owner privileges.
2. Check the existing catalog first. If the three original products are
   missing, review `db/neon/review/catalog-seed-review.sql` for an insert-only
   seed. It does not overwrite existing products or create sales, costs or
   stock quantities. Verify any other products and image URLs separately.
   Existing image URLs are preserved; external URLs still depend on their
   original host. Copy any required external assets to durable storage before
   retiring that host.
3. Verify both approved admin accounts can sign in at `/admin/login` and a
   non-admin cannot. Set actual inventory through the audited restock flow
   before recording completed sales. No quantities are inferred.
4. Verify product reads, uploads, inventory adjustments and pending/completed
   sales against the approved database. Sales reset remains disabled because
   its destructive routine is intentionally not granted to the runtime role.

## Map

The public map remains the captured 51-marker / 231-business snapshot in
`data/taptaptap-map.json`. Its SVG coordinates are not geographic coordinates.
The Neon map editor manages `public_map_locations`, but edits do not update the
capture. To make the editor authoritative, first review verified geographic
coordinates, provider IDs and projection for every marker, then separately
approve an import and reader change. Never derive sales from display counts.
