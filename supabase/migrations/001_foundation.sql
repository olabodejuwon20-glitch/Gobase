begin;
create schema gobase_private;
revoke all on schema gobase_private from public,anon;
grant usage on schema gobase_private to authenticated;
create table public.workspaces(
 id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users,
 name text not null check(length(trim(name)) between 1 and 64));
create table public.sites(
 id uuid primary key default gen_random_uuid(), workspace uuid not null references public.workspaces,
 name text not null check(length(trim(name)) between 1 and 64),
 domain text not null check(length(domain)<=253 and domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z]{2,63}$'),
 platform text not null check(platform in ('GoBase','WordPress')),created timestamptz default now(), unique(workspace,domain));
create table public.access(
 id uuid primary key default gen_random_uuid(),site uuid not null references public.sites,
 email text not null check(length(email)<=254 and email=lower(trim(email)) and email like '%_@_%._%'),
 member uuid references auth.users, expires timestamptz not null default now()+interval '24 hours',
 unique(site,email));
alter table public.workspaces enable row level security;
alter table public.sites enable row level security;
alter table public.access enable row level security;
revoke all on public.workspaces,public.sites,public.access from anon,authenticated;
grant select on public.workspaces,public.sites,public.access to authenticated;
grant insert(name) on public.workspaces to authenticated;
grant insert(workspace,name,domain,platform) on public.sites to authenticated;
grant insert(site,email),delete on public.access to authenticated;
create function gobase_private.owns_space(w uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.workspaces where id=w and owner=auth.uid()) $$;
create function gobase_private.owns_site(s uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.sites where id=s and gobase_private.owns_space(workspace)) $$;
create policy create_space on public.workspaces for insert to authenticated with check(owner=auth.uid());
create policy list_spaces on public.workspaces for select to authenticated using(owner=auth.uid() or exists(select from public.sites where workspace=workspaces.id));
create policy create_site on public.sites for insert to authenticated with check(gobase_private.owns_space(workspace));
create policy list_sites on public.sites for select to authenticated using(gobase_private.owns_space(workspace) or exists(select from public.access where site=sites.id and member=auth.uid()));
create policy see_access on public.access for select to authenticated using(gobase_private.owns_site(site) or member=auth.uid());
create policy invite on public.access for insert to authenticated with check(gobase_private.owns_site(site) and member is null);
create policy revoke_viewer on public.access for delete to authenticated using(gobase_private.owns_site(site));
create function gobase_private.redeem(code uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 update public.access set member=auth.uid() where id=code and member is null and expires>now()
 and email=(select lower(u.email) from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null)
 returning site into result;
 if result is null then raise exception 'Invalid or expired invitation. Confirm the invited email first.'; end if;
 return result;
end $$;
create function public.accept_invite(code uuid) returns uuid language sql security invoker set search_path='' as $$
 select gobase_private.redeem(code) $$;
revoke execute on function public.accept_invite(uuid),gobase_private.redeem(uuid),gobase_private.owns_site(uuid),gobase_private.owns_space(uuid) from public,anon;
grant execute on function public.accept_invite(uuid),gobase_private.redeem(uuid),gobase_private.owns_site(uuid),gobase_private.owns_space(uuid) to authenticated;
create table public.activity_log(
 id uuid primary key default gen_random_uuid(), workspace uuid not null references public.workspaces,
 actor uuid not null, operation text not null, target text not null, created timestamptz not null default clock_timestamp());
alter table public.activity_log enable row level security;
revoke all on public.activity_log from anon,authenticated;
grant select on public.activity_log to authenticated;
create policy owner_events on public.activity_log for select to authenticated using(gobase_private.owns_space(workspace));
create function gobase_private.record_change() returns trigger language plpgsql security definer set search_path='' as $$
declare wid uuid; label text; op text;
begin
 if tg_table_name='workspaces' then
  wid:=new.id; label:=new.name; op:='Workspace created';
 elsif tg_table_name='sites' then
  wid:=new.workspace; label:=new.name; op:='Website registered';
 else
  select workspace,name into wid,label from public.sites where id=case when tg_op='DELETE' then old.site else new.site end;
  op:=case tg_op when 'INSERT' then 'Invitation created' when 'UPDATE' then 'Invitation accepted' else 'Access removed' end;
 end if;
 insert into public.activity_log(workspace,actor,operation,target) values(wid,auth.uid(),op,label);
 return null;
end $$;
revoke execute on function gobase_private.record_change() from public,anon,authenticated;
create trigger workspace_event after insert on public.workspaces for each row execute function gobase_private.record_change();
create trigger site_event after insert on public.sites for each row execute function gobase_private.record_change();
create trigger access_event after insert or update or delete on public.access for each row execute function gobase_private.record_change();
create index workspace_owner_idx on public.workspaces(owner);
create index viewer_grants_idx on public.access(member,site);
create index workspace_activity_idx on public.activity_log(workspace,created desc);
create index activity_actor_idx on public.activity_log(actor);
commit;
