-- REVIEW ONLY. Requires separate approval; do not apply automatically.
-- The view exposes only public fields and never includes hidden rows.
-- A view is used instead of granting access to notes, IDs or creator details.
BEGIN;
DO $check$
BEGIN
  IF current_user <> 'neondb_owner' THEN
    RAISE EXCEPTION 'Trusted migration owner required';
  END IF;
END;
$check$;

CREATE VIEW public.public_map_display WITH (security_barrier = true) AS
SELECT city_name, province_name, city_latitude, city_longitude, display_count
FROM public.public_map_locations
WHERE is_visible = true;

REVOKE ALL ON public.public_map_display FROM PUBLIC;
GRANT SELECT ON public.public_map_display TO taptaptap_app;
COMMIT;
