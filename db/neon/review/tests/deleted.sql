BEGIN;
SET LOCAL ROLE ttt_test_app;
SET LOCAL ttt_test.subject = '00000000-0000-0000-0000-000000000011';
SELECT public.record_quick_physical_sale(p_product_id => '00000000-0000-0000-0000-000000000003',
  p_package_type => 'buy_1',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000001',
  p_idempotency_key => 'deleted-test', p_sale_status => 'pending');
RESET ROLE;
SELECT public.soft_delete_quick_sale((SELECT id FROM public.sales WHERE idempotency_key='deleted-test'),
  'test', '00000000-0000-0000-0000-000000000001');
SET LOCAL ROLE ttt_test_app;
-- Use a synthetic ID obtained by the owner, without granting table access.
RESET ROLE;
SELECT set_config('ttt_test.deleted_id', (SELECT id::text FROM public.sales WHERE idempotency_key='deleted-test'), true);
SET LOCAL ROLE ttt_test_app;
DO $$ BEGIN
  BEGIN
    PERFORM public.complete_pending_quick_sale(current_setting('ttt_test.deleted_id')::uuid,
      '00000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'Deleted completion accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Deleted sale cannot be changed.' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.cancel_quick_sale(current_setting('ttt_test.deleted_id')::uuid,
      'test', '00000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'Deleted cancellation accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Deleted sale cannot be changed.' THEN RAISE; END IF;
  END;
END $$;
ROLLBACK;
