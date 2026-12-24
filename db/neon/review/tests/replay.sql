BEGIN;
SET LOCAL ROLE ttt_test_app;
SET LOCAL ttt_test.subject = '00000000-0000-0000-0000-000000000011';
SELECT public.record_quick_physical_sale(
  p_product_id => '00000000-0000-0000-0000-000000000003',
  p_package_type => 'buy_1', p_actor_profile_id => '00000000-0000-0000-0000-000000000001',
  p_idempotency_key => 'sale-test', p_sale_status => 'completed');
DO $$ BEGIN
  BEGIN
    PERFORM public.record_quick_physical_sale(
      p_product_id => '00000000-0000-0000-0000-000000000004',
      p_package_type => 'buy_1', p_actor_profile_id => '00000000-0000-0000-0000-000000000001',
      p_idempotency_key => 'sale-test', p_sale_status => 'completed');
    RAISE EXCEPTION 'Substitution accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Idempotency key was already used for a different sale.' THEN RAISE; END IF;
  END;
END $$;
COMMIT;
