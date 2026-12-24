-- REVIEW ONLY: run after approval on an isolated disposable PostgreSQL 18 database.
-- No real identities. All fixture changes roll back.
BEGIN;
INSERT INTO public.profiles(id,user_id,email,role)
VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','test@example.invalid','admin');
INSERT INTO public.products(id,name,slug,price_single,price_bundle,status,current_stock,current_unit_cost)
VALUES ('00000000-0000-0000-0000-000000000003','Synthetic sign','synthetic-sign',899,1499,'published',50,200);
DO $$ BEGIN
  IF (SELECT current_stock FROM public.products WHERE slug='synthetic-sign') <> 50 THEN
    RAISE EXCEPTION 'Stock mismatch';
  END IF;
  BEGIN
    UPDATE public.products SET current_stock=-1 WHERE slug='synthetic-sign';
    RAISE EXCEPTION 'Negative stock accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;
-- Verify schema presence without assuming the application role is provisioned.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','products','sales','sale_items','payments',
    'inventory_movements','inventory_receipts','sale_expenses','analytics_events',
    'sale_locations','public_map_locations'] LOOP
    IF to_regclass('public.' || t) IS NULL THEN RAISE EXCEPTION 'Missing %',t; END IF;
  END LOOP;
END $$;
ROLLBACK;
