alter table public.products add column featured boolean not null default false,add column source_id text check(length(source_id) between 1 and 160);
grant insert(featured,source_id),update(featured) on public.products to authenticated;
create unique index products_source on public.products(site,env,lower(source_id)) where source_id is not null;
create table public.catalog_imports(
 id uuid primary key default gen_random_uuid(),site uuid not null references public.sites,
 env text not null check(env in ('Production','Staging','Development')),
 source text not null check(length(source) between 1 and 200),created timestamptz not null default now(),
 manifest jsonb not null default '{}',rolled_back timestamptz);
create index imports_site on public.catalog_imports(site,env,created desc);
alter table public.catalog_imports enable row level security;
revoke all on public.catalog_imports from anon,public,authenticated;
grant select,insert(site,env,source),update(manifest,rolled_back) on public.catalog_imports to authenticated;
create policy manage_imports on public.catalog_imports to authenticated using(gobase_private.owns_site(site) or gobase_private.can_edit(site,'store')) with check(gobase_private.owns_site(site) or gobase_private.can_edit(site,'store'));
alter table public.products add column import_id uuid references public.catalog_imports;
grant insert(import_id) on public.products to authenticated;
create index imported_products on public.products(import_id);

create function public.import_catalog(shop uuid,stage text,label text,items jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare batch uuid; x jsonb; saved public.products; ledger jsonb:='{}';
begin
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 500 then raise exception 'Import 1–500 rows';end if;
 perform pg_advisory_xact_lock(hashtext(shop::text||stage));
 insert into public.catalog_imports(site,env,source) values(shop,stage,label) returning id into batch;
 for x in select jsonb_array_elements(items) loop
 if exists(select from public.products p where p.site=shop and p.env=stage and
 (lower(trim(p.title))=lower(trim(x->>'title')) or exists(select from jsonb_array_elements(p.variants)a join jsonb_array_elements(x->'variants')b on lower(a->>'sku')=lower(b->>'sku')))) then raise exception 'Product or SKU already exists. Refresh your preview.';end if;
 insert into public.products(site,env,title,category,description,currency,price,sale,variants,published,featured,source_id,images,import_id)
 values(shop,stage,trim(x->>'title'),coalesce(x->>'category',''),coalesce(x->>'description',''),x->>'currency',(x->>'price')::numeric,(x->>'sale')::numeric,x->'variants',coalesce((x->>'published')::boolean,false),coalesce((x->>'featured')::boolean,false),nullif(trim(x->>'source_id'),''),array(select jsonb_array_elements_text(x->'images')),batch) returning * into saved;
 ledger=ledger||jsonb_build_object(saved.id::text,saved.updated);
 end loop;
 update public.catalog_imports set manifest=ledger where id=batch;
 return batch;
end $$;
create function public.undo_import(batch uuid) returns int language plpgsql security invoker set search_path='' as $$
declare b public.catalog_imports; n int;
begin
 select * into strict b from public.catalog_imports where id=batch and rolled_back is null for update;
 delete from public.products p where p.import_id=b.id and p.site=b.site and p.env=b.env and p.updated=(b.manifest->>p.id::text)::timestamptz and not exists(select from public.store_orders o where o.product=p.id);
 get diagnostics n=row_count;
 update public.catalog_imports set rolled_back=now() where id=batch;
 return n;
end $$;
revoke all on function public.import_catalog(uuid,text,text,jsonb),public.undo_import(uuid) from public,anon;
grant execute on function public.import_catalog(uuid,text,text,jsonb),public.undo_import(uuid) to authenticated;
create or replace function gobase_private.advance_order() returns trigger language plpgsql set search_path='' as $$
declare vs jsonb; idx int; amount int;
begin
 if new.status=old.status then return new;end if;
 if not ((old.status='Requested' and new.status in ('Confirmed','Cancelled')) or (old.status='Confirmed' and new.status in ('Shipped','Cancelled')) or (old.status='Shipped' and new.status='Completed')) then raise exception 'Invalid order change';end if;
 if new.status='Confirmed' or (new.status='Cancelled' and old.status='Confirmed') then
 select variants into vs from public.products where id=new.product for update;
 select n-1,(x->>'stock')::int into idx,amount from jsonb_array_elements(vs) with ordinality a(x,n) where x->>'sku'=new.sku;
 if idx is null then raise exception 'SKU missing. Restore it before confirming.';end if;
 if new.status='Confirmed' and vs->idx @> '{"untracked":true}' then raise exception 'Set an exact stock quantity in Inventory before confirming';end if;
 amount=amount+case when new.status='Confirmed' then -new.quantity else new.quantity end;
 if amount<0 then raise exception 'Not enough stock to confirm';end if;
 update public.products set variants=jsonb_set(vs,array[idx::text,'stock'],to_jsonb(amount)) where id=new.product;
 end if;
 return new;
end $$;
create or replace function gobase_private.catalog(shop uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',s.name,'products',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'title',title,'source_id',source_id,'featured',featured,'category',category,'description',description,'currency',currency,'price',price,'sale',sale,'images',images,'variants',(select jsonb_agg(jsonb_build_object('sku',v->>'sku','size',v->>'size','color',v->>'color','available',((v->>'stock')::int>0 or v @> '{"untracked":true}'))) from jsonb_array_elements(variants)v)) order by updated desc) from public.products p where p.site=s.id and p.env='Production' and p.published),'[]'::jsonb))
 from public.sites s where s.id=shop and 'store'=any(s.modules)
$$;
create or replace function gobase_private.request_order(shop uuid,item uuid,code text,qty int,buyer text,contact text,address text) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.products; v jsonb; receipt uuid;
begin
 perform 1 from public.sites where id=shop and 'store'=any(modules) for update;
 if not found then raise exception 'Store unavailable';end if;
 if (select count(*) from public.store_orders where site=shop and created>now()-interval '1 minute')>=20 then raise exception 'Too many requests';end if;
 select * into p from public.products where id=item and site=shop and env='Production' and published for share;
 select x into v from jsonb_array_elements(p.variants)x where x->>'sku'=code;
 if v is null or qty not between 1 and 999 or (not (v @> '{"untracked":true}') and (v->>'stock')::int<qty) then raise exception 'Unavailable quantity';end if;
 insert into public.store_orders(site,product,title,sku,selection,quantity,total,currency,customer,email,delivery) values(shop,item,p.title,code,concat_ws(' / ',nullif(v->>'size',''),nullif(v->>'color','')),qty,qty*coalesce(p.sale,p.price),p.currency,trim(buyer),lower(trim(contact)),trim(address)) returning id into receipt;
 return receipt;
end $$;
