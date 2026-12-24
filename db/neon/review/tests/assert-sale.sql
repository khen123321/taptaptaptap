DO $$ BEGIN
  IF (SELECT count(*) FROM public.sales WHERE idempotency_key='sale-test') <> 1 OR
     (SELECT total_amount FROM public.sales WHERE idempotency_key='sale-test') <> 899 OR
     (SELECT count(*) FROM public.payments p JOIN public.sales s ON s.id=p.sale_id
      WHERE s.idempotency_key='sale-test') <> 1 OR
     (SELECT count(*) FROM public.inventory_movements m JOIN public.sales s ON s.id=m.related_sale_id
      WHERE s.idempotency_key='sale-test' AND m.movement_type='sale_commit') <> 1 OR
     (SELECT current_stock FROM public.products WHERE slug='synthetic-a') <> 9 THEN
    RAISE EXCEPTION 'Sale replay changed snapshot or stock';
  END IF;
END $$;
