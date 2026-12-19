create table public.store_email_settings (
  site uuid primary key references public.sites on delete cascade,
  owner_enabled boolean not null default false,
  customer_enabled boolean not null default false,
  owner_email text not null default '' check (
    owner_email = '' or (length(owner_email) <= 254 and owner_email ~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>]+$')
  ),
  check (not owner_enabled or owner_email <> '')
);
alter table public.store_email_settings enable row level security;
revoke all on public.store_email_settings from public, anon, authenticated;
grant select, insert, update(owner_enabled, customer_enabled, owner_email) on public.store_email_settings to authenticated;
create policy manage_store_email on public.store_email_settings to authenticated
using (gobase_private.owns_site(site) or gobase_private.can_edit(site,'store'))
with check (gobase_private.owns_site(site) or gobase_private.can_edit(site,'store'));

create table gobase_private.order_email_worker (
  singleton boolean primary key check (singleton),
  secret_hash text not null
);
create table gobase_private.order_email_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.store_orders on delete cascade,
  kind text not null check (kind in ('owner','customer')),
  recipient text not null,
  shop_name text not null,
  payload jsonb not null,
  created timestamptz not null default now(),
  first_attempt timestamptz,
  available_at timestamptz not null default now(),
  lease uuid,
  sent_at timestamptz,
  unique (order_id, kind)
);
create index order_email_due on gobase_private.order_email_outbox(available_at)
where sent_at is null;

create function gobase_private.queue_order_email() returns trigger
language plpgsql security definer set search_path='' as $$
declare settings public.store_email_settings; shop_name text; payload jsonb;
begin
  select * into settings from public.store_email_settings where site=new.site;
  if not found or not (settings.owner_enabled or settings.customer_enabled) then return new; end if;
  select name into shop_name from public.sites where id=new.site;
  payload := jsonb_build_object(
    'site', new.site, 'title', new.title, 'selection', new.selection,
    'quantity', new.quantity, 'total', new.total, 'currency', new.currency
  );
  if settings.owner_enabled then
    insert into gobase_private.order_email_outbox(order_id,kind,recipient,shop_name,payload)
    values(new.id,'owner',settings.owner_email,shop_name,payload);
  end if;
  if settings.customer_enabled and new.email ~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>]+$' then
    insert into gobase_private.order_email_outbox(order_id,kind,recipient,shop_name,payload)
    values(new.id,'customer',new.email,shop_name,payload);
  end if;
  return new;
end $$;
revoke all on function gobase_private.queue_order_email() from public, anon, authenticated;
create trigger queue_order_email after insert on public.store_orders
for each row execute function gobase_private.queue_order_email();

-- Only a worker holding the server-side credential may lease or finish messages.
create function gobase_private.check_order_email_worker(worker_secret text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not exists (
    select from gobase_private.order_email_worker
    where secret_hash=encode(sha256(convert_to(worker_secret,'UTF8')),'hex')
  ) then raise exception 'Invalid worker credential' using errcode='42501'; end if;
end $$;
create function gobase_private.lease_order_emails(worker_secret text, order_ref uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare messages jsonb;
begin
  perform gobase_private.check_order_email_worker(worker_secret);
  with due as (
    select id from gobase_private.order_email_outbox
    where sent_at is null and available_at <= now()
      and created > now()-interval '7 days'
      and (first_attempt is null or first_attempt > now()-interval '23 hours')
    order by (order_id is distinct from order_ref), available_at for update skip locked limit 6
  ), leased as (
    update gobase_private.order_email_outbox m
    set available_at=now()+interval '5 minutes', lease=gen_random_uuid(),
        first_attempt=coalesce(first_attempt,now())
    from due where m.id=due.id
    returning m.id,m.order_id,m.kind,m.recipient,m.shop_name,m.payload,m.lease
  )
  select coalesce(jsonb_agg(to_jsonb(leased)), '[]') into messages from leased;
  return messages;
end $$;
create function gobase_private.finish_order_email(worker_secret text, message_id uuid, lease_id uuid, delivered boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform gobase_private.check_order_email_worker(worker_secret);
  update gobase_private.order_email_outbox
  set sent_at=case when delivered then now() end, lease=null
  where id=message_id and lease=lease_id and sent_at is null;
end $$;
create function public.lease_order_emails(worker_secret text, order_ref uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select gobase_private.lease_order_emails(worker_secret,order_ref)
$$;
create function public.finish_order_email(worker_secret text, message_id uuid, lease_id uuid, delivered boolean)
returns void language sql security invoker set search_path='' as $$
  select gobase_private.finish_order_email(worker_secret,message_id,lease_id,delivered)
$$;
revoke all on function gobase_private.check_order_email_worker(text) from public, anon, authenticated;
revoke all on function gobase_private.lease_order_emails(text,uuid), gobase_private.finish_order_email(text,uuid,uuid,boolean), public.lease_order_emails(text,uuid), public.finish_order_email(text,uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function gobase_private.lease_order_emails(text,uuid), gobase_private.finish_order_email(text,uuid,uuid,boolean), public.lease_order_emails(text,uuid), public.finish_order_email(text,uuid,uuid,boolean) to anon;
