create table gobase_private.helpdesk(
 id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
 subject text not null check(length(subject) between 1 and 120), thread jsonb not null,
 priority text not null default 'Normal',status text not null default 'Open', updated timestamptz not null default now());
create index helpdesk_owner on gobase_private.helpdesk(owner, updated desc);
create table gobase_private.support_staff(account uuid primary key references auth.users on delete cascade);
create table gobase_private.console_settings(
 name text primary key, enabled boolean not null);
insert into gobase_private.console_settings values
 ('AI analysis',true),('Ticket intake',true),('Morning briefing',false),('WordPress registration',true),('Maintenance',false);
alter table gobase_private.console_settings add column ends_at timestamptz;
create function public.dashboard_maintenance() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled and ends_at>now() from gobase_private.console_settings where name='Maintenance'),false)
$$;
revoke all on function public.dashboard_maintenance() from public;
grant execute on function public.dashboard_maintenance() to anon,authenticated;
create function gobase_private.registration_check() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.platform='WordPress' and not (select enabled from gobase_private.console_settings where name='WordPress registration') then
   raise exception 'New WordPress connections are paused. Existing sites remain available.';
 end if;
 return new;
end $$;
revoke all on function gobase_private.registration_check() from public,anon,authenticated;
create trigger check_new_connection before insert on public.sites for each row execute function gobase_private.registration_check();

create table gobase_private.console_events(
 actor uuid, event text not null, target uuid, created timestamptz default clock_timestamp());
create table gobase_private.console_copies(
 id uuid primary key default gen_random_uuid(), created timestamptz default now(), payload jsonb not null,
 checked timestamptz);
create table gobase_private.briefings(
 day date primary key, metrics jsonb not null);
do $$
declare rel text;
begin
 foreach rel in array array['helpdesk','support_staff','console_settings','console_events','console_copies','briefings'] loop
 execute format('alter table gobase_private.%I enable row level security',rel);
 execute format('revoke all on gobase_private.%I from public,anon,authenticated',rel);
 end loop;
end $$;

create function gobase_private.active_account() returns boolean language sql security definer stable set search_path='' as $$
 select exists(select from auth.users where id=auth.uid() and (banned_until is null or banned_until<=now()))
$$;
revoke all on function gobase_private.active_account() from public,anon,authenticated;
create or replace function gobase_private.session_verified() returns boolean language sql security definer stable set search_path='' as $$
 select gobase_private.active_account() and (coalesce(auth.jwt()->>'aal'='aal2',false)
 or not exists(select from auth.mfa_factors where user_id=auth.uid() and status='verified'))
$$;

create function public.support_inbox(cmd text default 'list', ticket uuid default null,
 subject_line text default null, body text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 staff boolean;
 selected gobase_private.helpdesk%rowtype;
 result jsonb;
begin
 if uid is null or not gobase_private.session_verified() or not exists(select from auth.users where id=uid and email_confirmed_at is not null)
 then raise insufficient_privilege; end if;
 staff:=exists(select from gobase_private.support_staff where account=uid) or exists(select from gobase_private.founders where account=uid);
 if staff and not exists(select from auth.sessions s join auth.mfa_factors m on m.id=s.factor_id
 where s.user_id=uid and s.id::text=auth.jwt()->>'session_id' and s.aal::text='aal2' and auth.jwt()->>'aal'='aal2'
 and m.user_id=uid and m.status='verified' and s.oauth_client_id is null and (s.not_after is null or s.not_after>now()))
 then raise insufficient_privilege;end if;
 if cmd in ('new','reply') and (body is null or length(trim(body)) not between 1 and 2000) then raise exception 'Invalid message';end if;
 if cmd='new' then
   perform pg_advisory_xact_lock(hashtext(uid::text));
   if not (select enabled from gobase_private.console_settings where name='Ticket intake') or
    (select count(*) from gobase_private.helpdesk where owner=uid and status<>'Resolved')>=10 then raise exception 'Intake limit';end if;
   insert into gobase_private.helpdesk(owner,subject,thread)
   values(uid,trim(subject_line),jsonb_build_array(jsonb_build_object('by','Requester','text',trim(body),'at',now()))) returning id into ticket;
 elsif cmd in ('urgent','normal') then
   if not staff then raise insufficient_privilege;end if;
   update gobase_private.helpdesk set priority=case when cmd='urgent' then 'High' else 'Normal' end,updated=now() where id=ticket;
   if not found then raise exception 'Ticket unavailable';end if;
 elsif cmd in ('resolve','reply','reopen') then
   select * into strict selected from gobase_private.helpdesk where id=ticket and (owner=uid or staff) for update;
   if cmd='reply' then
     if selected.status='Resolved' or jsonb_array_length(selected.thread)>=100 then raise exception 'Thread closed';end if;
     update gobase_private.helpdesk set thread=thread||jsonb_build_array(jsonb_build_object('by',case when owner=uid then 'Requester' else 'Support' end,'text',trim(body),'at',now())),
       status=case when owner=uid then 'Open' else 'Answered' end,updated=now() where id=ticket;
   else
     if cmd='reopen' and not staff then raise insufficient_privilege; end if;
     update gobase_private.helpdesk set status=case when cmd='resolve' then 'Resolved' else 'Open' end,updated=now() where id=ticket;
   end if;
 elsif cmd is distinct from 'list' then raise exception 'Unknown operation';
 end if;
 if cmd<>'list' then insert into gobase_private.console_events(actor,event,target) values(uid,'Ticket '||cmd,ticket);end if;
 if ticket is not null then
   select thread into strict result from gobase_private.helpdesk where id=ticket and (owner=uid or staff);
   return result;
 end if;
 select jsonb_agg(r) into result from (select id,subject,priority,status,updated from gobase_private.helpdesk where owner=uid or staff order by updated desc limit 100) r;
 return jsonb_build_object('staff',staff,'tickets',coalesce(result,'[]'::jsonb));
end $$;
revoke all on function public.support_inbox(text,uuid,text,text) from public,anon;
grant execute on function public.support_inbox(text,uuid,text,text) to authenticated;

create function gobase_private.save_config() returns void language plpgsql security definer set search_path='' as $$
begin
 insert into gobase_private.console_copies(payload) values(jsonb_build_object(
 'workspaces',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name)),'[]'::jsonb) from public.workspaces),
 'sites',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'workspace',workspace,'name',name,'domain',domain,'platform',platform)),'[]'::jsonb) from public.sites)));
 delete from gobase_private.console_copies where created<now()-interval '7 days';
end $$;
revoke all on function gobase_private.save_config() from public,anon,authenticated;

create function gobase_private.morning_report() returns void language plpgsql security definer set search_path='' as $$
begin
 if (select enabled from gobase_private.console_settings where name='Morning briefing') then
 insert into gobase_private.briefings values(current_date,jsonb_build_object(
 'websites',(select count(*) from public.sites),'registrations',(select count(*) from public.sites where created>now()-interval '1 day'),
 'tickets',(select count(*) from gobase_private.helpdesk where status<>'Resolved'),
 'unsent',(select count(*) from gobase_private.order_email_outbox where sent_at is null))) on conflict do nothing;
 end if;
 delete from gobase_private.briefings where day<current_date-30;
end $$;
revoke all on function gobase_private.morning_report() from public,anon,authenticated;
create function public.console_operations(cmd text default 'read', target_id uuid default null, choice text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 snap jsonb:=public.founder_snapshot();
 uid uuid:=auth.uid();
 payload_copy jsonb;
 directories jsonb;
begin
 if snap is null or snap ? 'challenge' or not gobase_private.active_account() then raise insufficient_privilege;end if;
 if (cmd in ('Suspend','Reactivate','Grant support','Remove support','Revoke session','Rename workspace','Change role','Revoke access') or (cmd='Enable' and choice='Maintenance')) and not exists(
 select from jsonb_array_elements(auth.jwt()->'amr') a where a->>'method'='totp'
 and to_timestamp((a->>'timestamp')::double precision)>clock_timestamp()-interval '2 minutes')
 then raise insufficient_privilege;end if;
 if cmd in ('Suspend','Reactivate','Grant support','Remove support') then
   if target_id=uid or exists(select from gobase_private.founders where account=target_id) then raise insufficient_privilege;end if;
   if cmd='Suspend' then
     update auth.users set banned_until='9999-01-01 00:00:00+00' where id=target_id and (banned_until is null or banned_until<=now());
     if not found then raise exception 'Not active';end if;
     delete from auth.sessions where user_id=target_id;
   elsif cmd='Reactivate' then
     update auth.users set banned_until=null where id=target_id and banned_until='9999-01-01 00:00:00+00'
     and exists(select from gobase_private.console_events where event='Suspend' and target=target_id);
     if not found then raise exception 'Not suspended by console';end if;
   elsif cmd='Grant support' then
     insert into gobase_private.support_staff select id from auth.users where id=target_id and email_confirmed_at is not null
     and (banned_until is null or banned_until<=now());
     if not found then raise exception 'Invalid staff account'; end if;
   else
     delete from gobase_private.support_staff where account=target_id;
     if not found then raise exception 'Not staff';end if;
   end if;
 elsif cmd in ('Change role','Revoke access') then
   if cmd='Change role' then
     if choice is null or choice not in ('Viewer','Client admin','Content editor') then raise exception 'Invalid role';end if;
     update public.access set role=choice where id=target_id and member is not null;
   else
     delete from public.access where id=target_id and member is not null;
   end if;
   if not found then raise exception 'Membership unavailable';end if;
 elsif cmd='Revoke session' then
   delete from auth.sessions where user_id=uid and id=target_id and id::text<>auth.jwt()->>'session_id';
   if not found then raise exception 'Invalid session';end if;
 elsif cmd='Rename workspace' then
   update public.workspaces set name=trim(choice) where id=target_id;
   if not found then raise exception 'Unknown workspace';end if;
 elsif cmd in ('Enable','Disable') then
   update gobase_private.console_settings set enabled=(cmd='Enable'),ends_at=case when choice='Maintenance' and cmd='Enable' then now()+interval '15 minutes' end where name=choice;
   if not found then raise exception 'Unknown feature';end if;
 elsif cmd='Create snapshot' then
   perform gobase_private.save_config();
 elsif cmd='Rehearse restore' then
   select payload into strict payload_copy from gobase_private.console_copies where id=target_id;
   create temporary table rehearsal_spaces(id uuid primary key,name text not null) on commit drop;
   create temporary table rehearsal_sites(id uuid primary key,workspace uuid not null references pg_temp.rehearsal_spaces,name text not null,domain text not null,platform text not null,unique(workspace,domain)) on commit drop;
   insert into pg_temp.rehearsal_spaces select * from jsonb_populate_recordset(null::pg_temp.rehearsal_spaces,payload_copy->'workspaces');
   insert into pg_temp.rehearsal_sites select * from jsonb_populate_recordset(null::pg_temp.rehearsal_sites,payload_copy->'sites');
   if (select count(*) from pg_temp.rehearsal_sites)<>jsonb_array_length(payload_copy->'sites') or
      (select count(*) from pg_temp.rehearsal_spaces)<>jsonb_array_length(payload_copy->'workspaces') then raise exception 'Count mismatch';end if;
   update gobase_private.console_copies set checked=now() where id=target_id;
 elsif cmd is distinct from 'read' then raise exception 'Unsupported operation';
 end if;
 if cmd<>'read' then insert into gobase_private.console_events(actor,event,target)
 values(uid,cmd||case when cmd in ('Enable','Disable','Change role') then ' '||choice else '' end,target_id);end if;
 directories:=jsonb_build_object(
 'Users',(select jsonb_agg(r) from (select left(u.id::text,8) account,coalesce(left(u.email,2)||'•••@'||split_part(u.email,'@',2),'—') contact,
 case when u.banned_until>now() then 'Suspended' when u.email_confirmed_at is null then 'Unconfirmed' else 'Confirmed' end status,
 (select count(*) from public.workspaces where owner=u.id) workspaces,u.created_at joined,
 u.id _id,case when f.account is not null then 'Founder' when st.account is not null then 'Support' else 'User' end _role
 from auth.users u left join gobase_private.founders f on f.account=u.id left join gobase_private.support_staff st on st.account=u.id order by u.created_at desc limit 100) r),
 'Workspaces',(select jsonb_agg(r) from (select w.name,left(w.owner::text,8) owner,count(s.id) websites,w.id _id,w.owner _owner from public.workspaces w left join public.sites s on s.workspace=w.id group by w.id order by w.name limit 100) r),
 'Websites',(select jsonb_agg(r) from (select s.name,s.domain,s.platform,s.created,s.workspace _workspace from public.sites s order by s.created desc limit 100) r),
 'Integrations',(select jsonb_agg(r) from (select s.platform,s.name website,s.domain,
 coalesce((select max(i.updated)::text from public.items i where i.site=s.id and i.env='Production' and i.kind='sync'),'No sync recorded') latest from public.sites s order by s.created desc limit 100) r),
 'Members',(select jsonb_agg(r) from (select left(a.member::text,8) account,s.domain,a.role,a.id _id,s.workspace _workspace from public.access a join public.sites s on s.id=a.site where a.member is not null order by s.domain,a.member limit 100) r),
 'Support',(select jsonb_agg(r) from (select left(id::text,8) ticket,subject,priority,status,updated,id _id from gobase_private.helpdesk order by updated desc limit 100) r),
 'Staff access',(select jsonb_agg(r) from (select 'Founder' as role,left(account::text,8) as account,'Platform' as scope,account _id from gobase_private.founders union all select 'Support',left(account::text,8),'Tickets only',account from gobase_private.support_staff) r),
 'Feature controls',(select jsonb_agg(r) from (select name,case when enabled and (ends_at is null or ends_at>now()) then 'Enabled' else 'Paused' end status from gobase_private.console_settings order by name) r),
 'My account',(select jsonb_agg(r) from (select left(id::text,8) session,case when id::text=auth.jwt()->>'session_id' then 'Current' else 'Other' end status,aal::text assurance,id _id from auth.sessions where user_id=uid) r),
 'Recovery',(select jsonb_agg(r) from (select created,jsonb_array_length(payload->'workspaces') workspaces,jsonb_array_length(payload->'sites') websites,coalesce(checked::text,'Not tested') rehearsal,id _id from gobase_private.console_copies order by created desc limit 100) r),
 'Operations',(select jsonb_agg(r) from (select event,left(actor::text,8) actor,coalesce(left(target::text,8),'Platform') target,created from gobase_private.console_events order by created desc limit 100) r),
 'Briefings',(select jsonb_agg(metrics||jsonb_build_object('day',day) order by day desc) from gobase_private.briefings));
 return jsonb_build_object('directories',directories,'tickets',(select count(*) from gobase_private.helpdesk where status<>'Resolved'),
 'urgent',(select count(*) from gobase_private.helpdesk where priority='High' and status<>'Resolved'),
 'resolved',(select count(*) from gobase_private.helpdesk where status='Resolved'));
end $$;
revoke all on function public.console_operations(text,uuid,text) from public,anon;
grant execute on function public.console_operations(text,uuid,text) to authenticated;
-- Supabase production runs these jobs in UTC. Local test databases run them directly.
do $$
begin
 if exists(select from pg_available_extensions where name='pg_cron') then
   create extension if not exists pg_cron;
   perform cron.schedule('gobase-daily-config','15 8 * * *','select gobase_private.save_config()');
   perform cron.schedule('gobase-founder-briefing','0 7 * * *','select gobase_private.morning_report()');
 end if;
end $$;
