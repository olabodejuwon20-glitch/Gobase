create index collection_records_by_id on public.items(parent, id) where kind = 'record';

create table gobase_private.collection_api_budget (
  key_id uuid primary key references public.items on delete cascade,
  window_start timestamptz not null,
  requests integer not null
);

create function gobase_private.collection_records(
  api_token text, collection_ref uuid, record_ref uuid,
  operation text, payload jsonb, after_id uuid, page_size integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  credential public.items;
  result public.items;
  may_write boolean;
  request_count integer;
  current_window timestamptz := date_trunc('minute', statement_timestamp());
  entries jsonb;
  next_cursor text;
begin
  if api_token is null or api_token !~ '^gb_[a-f0-9]{64}$' then
    raise exception 'Invalid key' using errcode = '28000';
  end if;

  select * into credential from public.items
    where kind = 'key' and data->>'hash' = encode(sha256(convert_to(api_token, 'UTF8')), 'hex')
    for share;
  if not found then raise exception 'Invalid key' using errcode = '28000'; end if;

  may_write := credential.data->>'scope' = 'record_write';
  if coalesce(credential.data->>'scope', '') not in ('record', 'record_write')
     or (operation <> 'GET' and not may_write) then
    raise exception 'Key scope denied' using errcode = '42501';
  end if;

  if not exists (
    select from public.items c join public.sites s on s.id = c.site
    where c.id = collection_ref and c.kind = 'collection' and c.site = credential.site
      and c.env = credential.env and 'collection' = any(s.modules)
  ) then raise exception 'Collection not found' using errcode = 'P0002'; end if;

  insert into gobase_private.collection_api_budget as b(key_id, window_start, requests)
    values(credential.id, current_window, 1)
  on conflict(key_id) do update
    set window_start = greatest(b.window_start, excluded.window_start),
        requests = case when b.window_start < excluded.window_start then 1 else b.requests + 1 end
    where b.window_start < excluded.window_start or b.requests < 60
  returning requests into request_count;
  if request_count is null then raise exception 'Rate limit reached' using errcode = 'PT429'; end if;

  if operation = 'GET' and record_ref is null then
    if page_size is null or page_size not between 1 and 100 then
      raise exception 'Limit must be 1 to 100' using errcode = '22023';
    end if;
    with page as (
      select id, title, data, published, updated from public.items
      where kind = 'record' and parent = collection_ref and site = credential.site and env = credential.env
        and (may_write or published) and (after_id is null or id > after_id)
      order by id limit page_size + 1
    ), visible as (select * from page order by id limit page_size)
    select coalesce(jsonb_agg(to_jsonb(visible) order by id), '[]'),
      case when (select count(*) from page) > page_size then max(id::text) end
    into entries, next_cursor from visible;
    return jsonb_build_object('records', entries, 'nextCursor', next_cursor);
  end if;

  if operation in ('POST', 'PATCH') then
    if jsonb_typeof(payload) is distinct from 'object' or payload = '{}'::jsonb
       or exists(select from jsonb_object_keys(payload) k where k not in ('title', 'data', 'published'))
       or (payload ? 'title' and jsonb_typeof(payload->'title') is distinct from 'string')
       or (payload ? 'published' and jsonb_typeof(payload->'published') is distinct from 'boolean')
       or (payload ? 'data' and jsonb_typeof(payload->'data') is distinct from 'object') then
      raise exception 'Invalid record payload' using errcode = '22023';
    end if;
    if exists(select from jsonb_each(coalesce(payload->'data', '{}'::jsonb)) e where jsonb_typeof(e.value) <> 'string') then
      raise exception 'Fields must be strings' using errcode = '22023';
    end if;
  end if;

  if operation = 'POST' and record_ref is null then
    if nullif(trim(payload->>'title'), '') is null or not (payload ? 'data') then
      raise exception 'Title and data are required' using errcode = '22023';
    end if;
    insert into public.items(site, env, kind, parent, title, data, published)
      values(credential.site, credential.env, 'record', collection_ref, trim(payload->>'title'),
        payload->'data', coalesce((payload->>'published')::boolean, false))
      returning * into result;
  elsif operation = 'GET' and record_ref is not null then
    select * into result from public.items
      where id = record_ref and parent = collection_ref and site = credential.site and env = credential.env
        and kind = 'record' and (may_write or published);
  elsif operation = 'PATCH' and record_ref is not null then
    update public.items set title = coalesce(trim(payload->>'title'), title),
      data = data || coalesce(payload->'data', '{}'::jsonb), published = coalesce((payload->>'published')::boolean, published)
      where id = record_ref and parent = collection_ref and site = credential.site and env = credential.env and kind = 'record'
      returning * into result;
  elsif operation = 'DELETE' and record_ref is not null then
    delete from public.items
      where id = record_ref and parent = collection_ref and site = credential.site and env = credential.env and kind = 'record'
      returning * into result;
  else
    raise exception 'Invalid operation' using errcode = '22023';
  end if;

  if result.id is null then raise exception 'Record not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', result.id, 'title', result.title, 'data', result.data,
    'published', result.published, 'updated', result.updated);
end $$;

create function public.collection_records(
  api_token text, collection_ref uuid, record_ref uuid,
  operation text, payload jsonb, after_id uuid, page_size integer
) returns jsonb language sql security invoker set search_path = '' as $$
  select gobase_private.collection_records(api_token, collection_ref, record_ref, operation, payload, after_id, page_size);
$$;
revoke all on function gobase_private.collection_records(text,uuid,uuid,text,jsonb,uuid,integer),
  public.collection_records(text,uuid,uuid,text,jsonb,uuid,integer) from public, anon, authenticated;
grant execute on function gobase_private.collection_records(text,uuid,uuid,text,jsonb,uuid,integer),
  public.collection_records(text,uuid,uuid,text,jsonb,uuid,integer) to anon;
