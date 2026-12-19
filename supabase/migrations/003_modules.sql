grant update(name) on public.workspaces to authenticated;
grant update(name,domain) on public.sites to authenticated;
create policy rename_space on public.workspaces for update to authenticated using(owner=auth.uid());
create policy edit_site on public.sites for update to authenticated using(gobase_private.owns_space(workspace));
create table public.items(
 id uuid primary key default gen_random_uuid(), site uuid not null references public.sites on delete cascade,
 env text not null check(env in ('Production','Staging','Development')),
 kind text not null check(kind in ('collection','record','entry','media','form','submission','key','sync')),
 parent uuid references public.items on delete cascade,
 title text not null check(length(trim(title)) between 1 and 160), data jsonb not null default '{}' check(jsonb_typeof(data)='object' and octet_length(data::text)<100000),
 published boolean not null default false, updated timestamptz not null default now());
create index item_site on public.items(site,env,kind);
create index item_parent on public.items(parent,updated);
create unique index entry_slug on public.items(site,env,(data->>'slug')) where kind='entry';
create unique index key_hash on public.items((data->>'hash')) where kind='key';
alter table public.items enable row level security;
revoke all on public.items from public,anon,authenticated;
grant select,insert(site,env,kind,parent,title,data,published),update(title,data,published),delete on public.items to authenticated;
create policy read_items on public.items for select to authenticated using(gobase_private.owns_site(site) or (kind not in ('submission','key') and exists(select from public.sites s where s.id=site)));
create policy add_items on public.items for insert to authenticated with check(gobase_private.owns_site(site) and kind<>'submission');
create policy change_items on public.items for update to authenticated using(gobase_private.owns_site(site) and kind not in ('key','submission','sync'));
create policy delete_items on public.items for delete to authenticated using(gobase_private.owns_site(site));
create function gobase_private.check_item() returns trigger language plpgsql set search_path='' as $$
declare fields jsonb; f jsonb; v text;
begin
 new.updated=clock_timestamp();
 if new.kind in ('collection','form') then
 fields=new.data->'fields';
 if jsonb_typeof(fields) is distinct from 'array' or jsonb_array_length(fields) not between 1 and 30 or (select count(distinct x->>'name') from jsonb_array_elements(fields)x)<>jsonb_array_length(fields) then raise exception 'Use 1–30 unique field names'; end if;
 for f in select jsonb_array_elements(fields) loop
 if (f->>'name') !~ '^[A-Za-z][A-Za-z0-9_]{0,39}$' or coalesce(f->>'type','') not in ('text','email','number','date') or jsonb_typeof(f->'required') is distinct from 'boolean' then raise exception 'Invalid field definition'; end if;
 end loop;
 if tg_op='UPDATE' and fields<>old.data->'fields' and exists(select from public.items where parent=new.id) then raise exception 'Schema locked while data exists'; end if;
 end if;
 if new.kind in ('record','submission') then
 select data->'fields' into fields from public.items where site=new.site and env=new.env and id=new.parent and kind=case new.kind when 'record' then 'collection' else 'form' end for update;
 if fields is null or exists(select from jsonb_object_keys(new.data) k where not exists(select from jsonb_array_elements(fields)x where x->>'name'=k)) then raise exception 'Invalid fields'; end if;
 for f in select jsonb_array_elements(fields) loop
 v=trim(coalesce(new.data->>(f->>'name'),''));
 if (v='' and (f->>'required')::boolean) or length(v)>4000 or (v<>'' and case f->>'type' when 'email' then v !~ '^[^ @]+@[^ @]+[.][^ @]+$' when 'number' then v !~ '^-?[0-9]+([.][0-9]+)?$' when 'date' then v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or v::date::text<>v else false end) then raise exception 'Check field %',f->>'name'; end if;
 end loop;
 elsif new.parent is not null then raise exception 'Unexpected parent'; end if;
 return new;
end $$;
create trigger check_item before insert or update on public.items for each row execute function gobase_private.check_item();
create function gobase_private.item_event() returns trigger language plpgsql security definer set search_path='' as $$
declare r public.items;
begin
 if tg_op='DELETE' then r=old; else r=new; end if;
 insert into public.activity_log(workspace,actor,operation,target) select workspace,coalesce(auth.uid(),'00000000-0000-0000-0000-000000000000'::uuid),initcap(r.kind)||case tg_op when 'INSERT' then ' added' when 'DELETE' then ' removed' else ' updated' end,name||' / '||r.env||' / '||r.title from public.sites where id=r.site;
 return null;
end $$;
create trigger item_event after insert or update or delete on public.items for each row execute function gobase_private.item_event();
create function gobase_private.website_request(resource uuid,payload jsonb,token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.items; result jsonb;
begin
 if token is not null then
 select * into r from public.items where kind='key' and data->>'hash'=encode(sha256(convert_to(token,'UTF8')),'hex');
 if not found then raise exception 'Invalid credential'; end if;
 select coalesce(jsonb_agg(to_jsonb(t)),'[]') into result from (select id,parent,title,data,updated from public.items where site=r.site and env=r.env and kind=r.data->>'scope' and kind in ('entry','record') and published and (resource is null or parent=resource or id=resource) order by updated desc limit 100)t;
 return result;
 end if;
 select * into r from public.items where id=resource and kind='form' and published for update;
 if not found then raise exception 'Unavailable'; end if;
 if payload is null then return jsonb_build_object('title',r.title,'fields',r.data->'fields'); end if;
 if (select count(*) from public.items where parent=r.id and updated>now()-interval '1 minute')>=15 then raise exception 'Rate limit'; end if;
 insert into public.items(site,env,kind,parent,title,data) values(r.site,r.env,'submission',r.id,r.title,payload);
 return jsonb_build_object('message',r.data->>'message');
end $$;
create function public.website_request(resource uuid default null,payload jsonb default null,token text default null) returns jsonb language sql security invoker set search_path='' as $$ select gobase_private.website_request(resource,payload,token) $$;
grant usage on schema gobase_private to anon;
revoke all on function gobase_private.check_item(),gobase_private.item_event(),gobase_private.website_request(uuid,jsonb,text),public.website_request(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function gobase_private.website_request(uuid,jsonb,text),public.website_request(uuid,jsonb,text) to anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('gobase','gobase',false,5242880,array['image/png','image/jpeg','image/webp']);
create policy media_read on storage.objects for select to authenticated using(bucket_id='gobase' and exists(select from public.sites s where s.id::text=split_part(objects.name,'/',1)));
create policy media_add on storage.objects for insert to authenticated with check(bucket_id='gobase' and gobase_private.owns_site(split_part(name,'/',1)::uuid));
create policy media_delete on storage.objects for delete to authenticated using(bucket_id='gobase' and gobase_private.owns_site(split_part(name,'/',1)::uuid));
