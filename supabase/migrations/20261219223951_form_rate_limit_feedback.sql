create or replace function gobase_private.website_request(resource uuid,payload jsonb,token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.items; result jsonb;
begin
 if token is not null then
 select * into r from public.items where kind='key' and data->>'hash'=encode(sha256(convert_to(token,'UTF8')),'hex');
 if not found then raise exception 'Invalid credential'; end if;
 select coalesce(jsonb_agg(to_jsonb(t)),'[]') into result from (select id,parent,title,data,updated from public.items where site=r.site and env=r.env and kind=r.data->>'scope' and kind in ('entry','record') and published and (resource is null or parent=resource or id=resource) order by updated desc limit 100)t;
 return result;
 end if;
 select * into r from public.items where id=resource and kind='form' and published for update;
 if not found then raise exception 'Unavailable' using errcode='P0002'; end if;
 if payload is null then return jsonb_build_object('title',r.title,'fields',r.data->'fields'); end if;
 if jsonb_typeof(payload) <> 'object' or octet_length(payload::text) >= 100000 then
  raise exception 'Invalid form answers' using errcode='22023';
 end if;
 if (select count(*) from jsonb_each(payload)) > 30
    or exists (select from jsonb_each(payload) e where jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') > 4000) then
  raise exception 'Invalid form answers' using errcode='22023';
 end if;
 if (select count(*) from public.items where parent=r.id and updated>now()-interval '1 minute')>=15 then raise exception 'Rate limit' using errcode='PT429'; end if;
 insert into public.items(site,env,kind,parent,title,data) values(r.site,r.env,'submission',r.id,r.title,payload);
 return jsonb_build_object('message',r.data->>'message');
end $$;
