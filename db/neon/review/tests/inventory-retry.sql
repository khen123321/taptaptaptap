BEGIN;
SET LOCAL ROLE ttt_test_app;
SET LOCAL ttt_test.subject = '00000000-0000-0000-0000-000000000011';
SELECT public.adjust_product_inventory('00000000-0000-0000-0000-000000000003', 5,
  'restock', 'test', 'notes', '00000000-0000-0000-0000-000000000001', ' retry ',
  200, 'supplier', 20, '2026-01-01', true);
SELECT public.adjust_product_inventory('00000000-0000-0000-0000-000000000003', 5,
  'restock', 'test', 'notes', '00000000-0000-0000-0000-000000000001', 'retry',
  200, 'supplier', 20, '2026-01-01', true);
DO $$ BEGIN
  BEGIN
    PERFORM public.adjust_product_inventory('00000000-0000-0000-0000-000000000003', 5,
      'restock', 'test', 'notes', '00000000-0000-0000-0000-000000000001', 'retry',
      201, 'supplier', 20, '2026-01-01', true);
    RAISE EXCEPTION 'Changed cost accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Idempotency key was already used for a different inventory adjustment.' THEN RAISE; END IF;
  END;
END $$;
SET LOCAL ttt_test.subject = '00000000-0000-0000-0000-000000000012';
DO $$ BEGIN
  BEGIN
    PERFORM public.adjust_product_inventory('00000000-0000-0000-0000-000000000003', 5,
      'restock', 'test', 'notes', '00000000-0000-0000-0000-000000000002', 'retry',
      200, 'supplier', 20, '2026-01-01', true);
    RAISE EXCEPTION 'Changed actor accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Idempotency key was already used for a different inventory adjustment.' THEN RAISE; END IF;
  END;
END $$;
COMMIT;
