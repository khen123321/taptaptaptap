-- Test-only, disposable owner fixture. NEVER use this identity in production.
-- The candidate itself always returns NULL and grants no runtime access.
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('ttt_test.subject', true), '')::uuid $$;
CREATE ROLE ttt_test_app NOLOGIN;
GRANT USAGE ON SCHEMA public, auth TO ttt_test_app;
GRANT EXECUTE ON FUNCTION auth.uid() TO ttt_test_app;
GRANT EXECUTE ON FUNCTION public.adjust_product_inventory(uuid,integer,text,text,text,uuid,text,numeric,text,numeric,date,boolean),
  public.record_quick_physical_sale(uuid,text,integer,numeric,text,text,text,uuid,text,text,timestamptz,jsonb,jsonb),
  public.complete_pending_quick_sale(uuid,uuid,text,timestamptz),
  public.cancel_quick_sale(uuid,text,uuid,text),
  public.soft_delete_quick_sale(uuid,text,uuid,text),
  public.update_quick_sale(uuid,uuid,text,integer,numeric,text,text,text,uuid,text,timestamptz,jsonb,jsonb)
TO ttt_test_app;
