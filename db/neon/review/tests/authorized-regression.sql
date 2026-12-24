-- NOT EXECUTED. Requires an approved disposable PG18 identity/role harness.
-- Harness supplies synthetic settings: ttt_test.admin_id, product_id, other_id,
-- sale_id (a soft-deleted pending sale), request_key. Never use production IDs.
-- Run as future authorized role with a verified matching subject, not owner.
BEGIN;
DO $test$
DECLARE
  actor uuid := current_setting('ttt_test.admin_id')::uuid;
  product uuid := current_setting('ttt_test.product_id')::uuid;
  other_product uuid := current_setting('ttt_test.other_id')::uuid;
  deleted_sale uuid := current_setting('ttt_test.sale_id')::uuid;
  k text := current_setting('ttt_test.request_key');
  first_result jsonb;
  replay jsonb;
BEGIN
  BEGIN
    PERFORM public.complete_pending_quick_sale(deleted_sale, actor);
    RAISE EXCEPTION 'Deleted completion unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Deleted sale cannot be changed.' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.cancel_quick_sale(deleted_sale, 'test', actor);
    RAISE EXCEPTION 'Deleted cancellation unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Deleted sale cannot be changed.' THEN RAISE; END IF;
  END;
  first_result := public.record_quick_physical_sale(p_product_id => product,
    p_package_type => 'buy_1', p_actor_profile_id => actor,
    p_idempotency_key => k, p_sale_status => 'pending');
  -- Future harness changes the product price before the replay assertion.
  replay := public.record_quick_physical_sale(p_product_id => product,
    p_package_type => 'buy_1', p_actor_profile_id => actor,
    p_idempotency_key => k, p_sale_status => 'pending');
  IF first_result IS DISTINCT FROM replay THEN RAISE EXCEPTION 'Replay differs'; END IF;
  BEGIN
    PERFORM public.record_quick_physical_sale(p_product_id => other_product,
      p_package_type => 'buy_1', p_actor_profile_id => actor,
      p_idempotency_key => k, p_sale_status => 'pending');
    RAISE EXCEPTION 'Substitution unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Idempotency key was already used for a different sale.' THEN RAISE; END IF;
  END;
END
$test$;
ROLLBACK;
