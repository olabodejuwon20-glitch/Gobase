-- Run from a trusted connection. Only ciphertext leaves PostgreSQL.
-- Replace the public recipient placeholder with an ASCII-armored OpenPGP public key.
with snapshot as (
select jsonb_build_object(
  'version',1,'captured_at',statement_timestamp(),
  'relations',(select jsonb_agg(schemaname||'.'||tablename order by schemaname,tablename)
    from pg_tables where schemaname in ('public','gobase_private')),
  'auth.users',(select coalesce(jsonb_agg(u),'[]') from
    (select id,email,created_at,email_confirmed_at,banned_until from auth.users) u),
  'storage.objects',(select coalesce(jsonb_agg(o),'[]') from storage.objects o),
  'storage.buckets',(select coalesce(jsonb_agg(b),'[]') from storage.buckets b),
  'public.workspaces',(select coalesce(jsonb_agg(t),'[]') from public.workspaces t),
  'public.sites',(select coalesce(jsonb_agg(t),'[]') from public.sites t),
  'public.access',(select coalesce(jsonb_agg(t),'[]') from public.access t),
  'public.activity_log',(select coalesce(jsonb_agg(t),'[]') from public.activity_log t),
  'public.items',(select coalesce(jsonb_agg(t),'[]') from public.items t),
  'public.catalog_imports',(select coalesce(jsonb_agg(t),'[]') from public.catalog_imports t),
  'public.products',(select coalesce(jsonb_agg(t),'[]') from public.products t),
  'public.store_orders',(select coalesce(jsonb_agg(t),'[]') from public.store_orders t),
  'public.store_email_settings',(select coalesce(jsonb_agg(t),'[]') from public.store_email_settings t),
  'public.account_deletion_requests',(select coalesce(jsonb_agg(t),'[]') from public.account_deletion_requests t),
  'gobase_private.order_email_worker',(select coalesce(jsonb_agg(t),'[]') from gobase_private.order_email_worker t),
  'gobase_private.order_email_outbox',(select coalesce(jsonb_agg(t),'[]') from gobase_private.order_email_outbox t),
  'gobase_private.collection_api_budget',(select coalesce(jsonb_agg(t),'[]') from gobase_private.collection_api_budget t),
  'gobase_private.founders',(select coalesce(jsonb_agg(t),'[]') from gobase_private.founders t),
  'gobase_private.console_tasks',(select coalesce(jsonb_agg(t),'[]') from gobase_private.console_tasks t),
  'gobase_private.helpdesk',(select coalesce(jsonb_agg(t),'[]') from gobase_private.helpdesk t),
  'gobase_private.support_staff',(select coalesce(jsonb_agg(t),'[]') from gobase_private.support_staff t),
  'gobase_private.console_settings',(select coalesce(jsonb_agg(t),'[]') from gobase_private.console_settings t),
  'gobase_private.console_events',(select coalesce(jsonb_agg(t),'[]') from gobase_private.console_events t),
  'gobase_private.console_copies',(select coalesce(jsonb_agg(t),'[]') from gobase_private.console_copies t),
  'gobase_private.briefings',(select coalesce(jsonb_agg(t),'[]') from gobase_private.briefings t),
  'gobase_private.request_budget',(select coalesce(jsonb_agg(t),'[]') from gobase_private.request_budget t)
) as payload)
select encode(extensions.pgp_pub_encrypt(payload::text,
  extensions.dearmor($recipient$PUBLIC_KEY_HERE$recipient$),
  'cipher-algo=aes256,compress-algo=1,compress-level=6'), 'base64') as archive
from snapshot;
