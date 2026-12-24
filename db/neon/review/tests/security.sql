BEGIN;
SET LOCAL ROLE ttt_test_app;
DO $$ BEGIN
  BEGIN
    PERFORM public.adjust_product_inventory('00000000-0000-0000-0000-000000000003', 1,
      'restock', 'test', null, '00000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'Missing identity accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Verified admin identity required.' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.reset_all_sales_data('00000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'Reset accessible';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.commit_sale_inventory('00000000-0000-0000-0000-000000000005',
      '00000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'Helper accessible';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SET LOCAL ttt_test.subject = '00000000-0000-0000-0000-000000000012';
DO $$ BEGIN
  BEGIN
    PERFORM public.record_quick_physical_sale(p_product_id => '00000000-0000-0000-0000-000000000003',
      p_package_type => 'buy_1',
      p_actor_profile_id => '00000000-0000-0000-0000-000000000001', p_idempotency_key => 'sale-test');
    RAISE EXCEPTION 'Mismatched actor accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Verified admin identity required.' THEN RAISE; END IF;
  END;
END $$;
ROLLBACK;
