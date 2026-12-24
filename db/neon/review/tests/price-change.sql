UPDATE public.products SET price_single=999, default_physical_price=999
WHERE id='00000000-0000-0000-0000-000000000003';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.products WHERE slug='synthetic-a' AND price_single=999) THEN
    RAISE EXCEPTION 'Price did not change';
  END IF;
END $$;
