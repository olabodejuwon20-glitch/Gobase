-- The signed token can outlive a revoked Supabase session. Require both.
create or replace function gobase_private.session_verified() returns boolean
language sql stable security definer set search_path='' as $$
  select gobase_private.active_account() and exists (
    select from auth.sessions s
    where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after>now()) and s.oauth_client_id is null
      and (not exists (select from auth.mfa_factors f where f.user_id=s.user_id and f.status='verified')
        or (auth.jwt()->>'aal'='aal2' and s.aal::text='aal2' and exists (
          select from auth.mfa_factors f
          where f.user_id=s.user_id and f.id=s.factor_id and f.status='verified')))
  )
$$;

-- Maintain PostgREST signatures. Keep the privileged bodies outside the public API.
alter function public.dashboard_maintenance() set schema gobase_private;
alter function public.founder_snapshot() set schema gobase_private;
alter function public.console_operations(text,uuid,text) set schema gobase_private;
alter function public.console_task(text,uuid) set schema gobase_private;
alter function public.support_inbox(text,uuid,text,text) set schema gobase_private;

create function public.dashboard_maintenance() returns boolean
language sql stable security invoker set search_path='' as $$
  select gobase_private.dashboard_maintenance()
$$;
create function public.founder_snapshot() returns jsonb
language sql security invoker set search_path='' as $$
  select gobase_private.founder_snapshot()
$$;
create function public.console_operations(cmd text default 'read', target_id uuid default null, choice text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select gobase_private.console_operations(cmd,target_id,choice)
$$;
create function public.console_task(command text, ref uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
  select gobase_private.console_task(command,ref)
$$;
create function public.support_inbox(cmd text default 'list', ticket uuid default null,
  subject_line text default null, body text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select gobase_private.support_inbox(cmd,ticket,subject_line,body)
$$;
revoke all on function public.dashboard_maintenance() from public;
grant execute on function public.dashboard_maintenance() to anon,authenticated;
revoke all on function public.founder_snapshot(),public.console_operations(text,uuid,text),
  public.console_task(text,uuid),public.support_inbox(text,uuid,text,text) from public,anon;
grant execute on function public.founder_snapshot(),public.console_operations(text,uuid,text),
  public.console_task(text,uuid),public.support_inbox(text,uuid,text,text) to authenticated;

-- One row per account and operation across all deployed instances. No request bodies.
create table gobase_private.request_budget(
  actor uuid references auth.users(id) on delete cascade,
  area text, window_start timestamptz not null, calls integer not null,
  primary key(actor,area)
);
alter table gobase_private.request_budget enable row level security;
revoke all on gobase_private.request_budget from public,anon,authenticated;
create function gobase_private.consume_budget(operation text) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  maximum integer := case operation when 'report' then 10 when 'support' then 20
    when 'images' then 120 when 'shopify' then 60 end;
  total integer;
begin
  if maximum is null or not gobase_private.session_verified() then raise insufficient_privilege; end if;
  insert into gobase_private.request_budget as b(actor,area,window_start,calls)
  values (auth.uid(),operation,date_trunc('minute',statement_timestamp()),1)
  on conflict (actor,area) do update set
    calls=case when b.window_start<excluded.window_start then 1 else b.calls+1 end,
    window_start=greatest(b.window_start,excluded.window_start)
  returning calls into total;
  if total>maximum then raise sqlstate 'PT429' using message='Please retry in a minute.'; end if;
  return true;
end $$;
revoke all on function gobase_private.consume_budget(text) from public,anon;
grant execute on function gobase_private.consume_budget(text) to authenticated;

create function public.operation_budget(operation text) returns boolean
language sql security invoker set search_path='' as $$
  select case when operation in ('shopify','images') then gobase_private.consume_budget(operation) else false end
$$;

create function gobase_private.limit_ticket_changes() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform gobase_private.consume_budget('support');
  return new;
end $$;
revoke all on function gobase_private.limit_ticket_changes() from public,anon,authenticated;
create trigger limit_ticket_changes before insert or update on gobase_private.helpdesk
  for each row execute function gobase_private.limit_ticket_changes();

-- Never return directories, customer identifiers or message contents to the AI route.
create function gobase_private.console_report_context() returns jsonb
language plpgsql security definer set search_path='' as $$
declare snap jsonb;
begin
  if not exists(select from gobase_private.founders where account=auth.uid()) then raise insufficient_privilege; end if;
  perform gobase_private.consume_budget('report');
  if not exists(select from gobase_private.console_settings where name='AI analysis' and enabled)
    then raise sqlstate 'PT503' using message='AI analysis is paused.'; end if;
  snap:=gobase_private.founder_snapshot();
  if snap is null or snap ? 'challenge' then raise insufficient_privilege; end if;
  return jsonb_build_object('users',snap->'users','websites',snap->'websites','workspaces',snap->'workspaces',
    'week',snap->'week','pending',snap->'pending','reviews',snap->'reviews','at',snap->'at');
end $$;
create function public.console_report_context() returns jsonb
language sql security invoker set search_path='' as $$
  select gobase_private.console_report_context()
$$;
revoke all on function public.operation_budget(text),public.console_report_context(),
  gobase_private.console_report_context() from public,anon;
grant execute on function public.operation_budget(text),public.console_report_context(),
  gobase_private.console_report_context() to authenticated;
notify pgrst, 'reload schema';

-- Protect temporary originals on reads as well as writes after a session ends.
create policy image_inbox_session on storage.objects as restrictive for all to authenticated
using (bucket_id <> 'image-inbox' or (select gobase_private.session_verified()))
with check (bucket_id <> 'image-inbox' or ((select gobase_private.session_verified())
  and name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}/(catalog|gobase)/(Production|Development|Staging)/[a-f0-9-]{36}$'));
