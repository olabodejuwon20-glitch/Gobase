-- Founder access is granted out of band by database administrators only.
create table gobase_private.founders (
  account uuid primary key references auth.users on delete cascade
);
alter table gobase_private.founders enable row level security;
revoke all on gobase_private.founders from public, anon, authenticated;

create function public.founder_snapshot() returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid();
begin
 if uid is null or not exists (
   select 1 from gobase_private.founders f
   join auth.users u on u.id=f.account
   join auth.sessions s on s.user_id=u.id
   where f.account=uid and u.email_confirmed_at is not null
     and s.id::text=auth.jwt()->>'session_id'
     and (s.not_after is null or s.not_after>now())
     and s.oauth_client_id is null
 ) then raise insufficient_privilege; end if;
 if (auth.jwt()->>'aal') is distinct from 'aal2' or not exists (
   select 1 from auth.sessions s join auth.mfa_factors m on m.id=s.factor_id
   where s.user_id=uid and s.id::text=auth.jwt()->>'session_id'
     and s.aal::text='aal2' and m.user_id=uid and m.status='verified'
 ) then return jsonb_build_object('challenge',true); end if;
 return jsonb_build_object(
 'at',now(),
 'users',(select count(*) from auth.users),
 'workspaces',(select count(*) from public.workspaces),
 'websites',(select count(*) from public.sites),
 'pending',(select count(*) from gobase_private.order_email_outbox where sent_at is null),
 'reviews',(select count(*) from public.account_deletion_requests),
 'week',(select jsonb_agg(total order by day) from (
   select day,(select count(*) from public.sites where created>=day and created<day+interval '1 day') total
   from generate_series(date_trunc('day',now())-interval '6 days',date_trunc('day',now()),interval '1 day') day
 ) days),
 'directories',jsonb_build_object(
 'Users',(select jsonb_agg(r) from (select left(id::text,8) account,case when email_confirmed_at is null then 'Unconfirmed' else 'Confirmed' end status,created_at joined from auth.users order by created_at desc limit 100) r),
 'Workspaces',(select jsonb_agg(r) from (select w.name,left(w.owner::text,8) owner,count(s.id) websites from public.workspaces w left join public.sites s on w.id=s.workspace group by w.id order by w.name limit 100) r),
 'Websites',(select jsonb_agg(r) from (select name,domain,platform,created from public.sites order by created desc limit 100) r),
 'Integrations',(select jsonb_agg(r) from (select platform,count(*) websites,max(created) latest from public.sites group by platform) r),
 'Email delivery',(select jsonb_agg(r) from (select left(id::text,8) message,kind,case when sent_at is not null then 'Sent' when lease is not null then 'Processing' else 'Queued' end status,created from gobase_private.order_email_outbox order by created desc limit 100) r),
 'Audit log',(select jsonb_agg(r) from (select operation,left(workspace::text,8) workspace,created from public.activity_log order by created desc limit 100) r),
 'Privacy requests',(select jsonb_agg(r) from (select left(account::text,8) account,requested_at requested from public.account_deletion_requests order by requested_at desc limit 100) r)
 ));
end $$;
revoke all on function public.founder_snapshot() from public,anon;
grant execute on function public.founder_snapshot() to authenticated;
