-- Only the owning database routines need access to these internal tables.
alter table gobase_private.collection_api_budget enable row level security;
alter table gobase_private.order_email_worker enable row level security;
alter table gobase_private.order_email_outbox enable row level security;
revoke all on gobase_private.collection_api_budget,
  gobase_private.order_email_worker, gobase_private.order_email_outbox
  from public, anon, authenticated;

-- Keep role changes distinct from invitation acceptance in the owner audit log.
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
    values(wid,auth.uid(),op,label);
  return null;
end $$;
