-- Requests survive review until cancellation or Auth account deletion.
create table public.account_deletion_requests (
  account uuid primary key default auth.uid() references auth.users on delete cascade,
  requested_at timestamptz not null default now()
);
alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from public, anon, authenticated;
grant select, insert(account), delete on public.account_deletion_requests to authenticated;
create policy own_deletion_request on public.account_deletion_requests
  for all to authenticated using (account = auth.uid() and (select gobase_private.session_verified()))
  with check (account = auth.uid() and (select gobase_private.session_verified()));

-- Deleting an Auth identity removes its memberships. Ownership still restricts deletion.
alter table public.access drop constraint access_member_fkey,
  add constraint access_member_fkey foreign key(member) references auth.users on delete cascade;
create or replace function gobase_private.record_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  wid uuid;
  label text;
  op text;
begin
  if tg_table_name = 'workspaces' then
    wid := new.id;
    label := new.name;
    op := 'Workspace created';
  elsif tg_table_name = 'sites' then
    wid := new.workspace;
    label := new.name;
    op := 'Website registered';
  else
    select workspace, name into wid, label from public.sites
      where id = case when tg_op = 'DELETE' then old.site else new.site end;
    op := case
      when tg_op = 'INSERT' then 'Invitation created'
      when tg_op = 'DELETE' then 'Access removed'
      when old.member is null and new.member is not null then 'Invitation accepted'
      when old.role is distinct from new.role then 'Role changed from ' || old.role || ' to ' || new.role
      else 'Access updated'
    end;
  end if;
  insert into public.activity_log(workspace,actor,operation,target)
    values(wid,coalesce(auth.uid(),'00000000-0000-0000-0000-000000000000'::uuid),op,label);
  return null;
end $$;

-- Preview a bounded batch. Only explicitly reviewed IDs may be removed.
create function public.review_enquiries(shop uuid, stage text, days integer, reviewed uuid[] default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare selected uuid[]; removed integer;
begin
  if not gobase_private.owns_site(shop) or not gobase_private.session_verified()
     or days is null or days not in (30,90,180,365) or stage not in ('Production','Staging','Development')
     or cardinality(reviewed)>500 then
    raise exception 'Invalid retention request' using errcode='42501';
  end if;
  if reviewed is null then
    select array(select id from public.items where site=shop and env=stage and kind='submission'
      and updated < now()-make_interval(days=>days) order by updated,id limit 500) into selected;
    return jsonb_build_object('ids',selected);
  end if;
  delete from public.items i where i.site=shop and i.env=stage and i.kind='submission'
    and i.id=any(reviewed) and i.updated < now()-make_interval(days=>days)
    and not exists (select 1 from public.items child where child.parent=i.id);
  get diagnostics removed = row_count;
  return jsonb_build_object('removed',removed);
end $$;
revoke all on function public.review_enquiries(uuid,text,integer,uuid[]) from public,anon;
grant execute on function public.review_enquiries(uuid,text,integer,uuid[]) to authenticated;
