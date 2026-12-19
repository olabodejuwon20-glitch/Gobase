alter table public.sites add column purpose text not null default 'Custom' check(length(trim(purpose)) between 1 and 60),
 add column modules text[] not null default array['entry','collection','media','form','key'] check(modules <@ array['entry','collection','media','form','key','store'] and cardinality(modules)>0);
grant insert(purpose,modules),update(purpose,modules) on public.sites to authenticated;

create table public.products(
 id uuid primary key default gen_random_uuid(),site uuid not null references public.sites,
 env text not null check(env in ('Production','Development','Staging')),
 title text not null check(length(trim(title)) between 1 and 120),
 category text not null default '' check(length(category)<=60),
 description text not null default '' check(length(description)<=5000),
 currency text not null check(currency ~ '^[A-Z]{3}$'),
 price numeric(14,2) not null check(price>0), sale numeric(14,2) check(sale>0 and sale<price),
 images text[] not null default '{}' check(cardinality(images)<=8),
 variants jsonb not null, published boolean not null default false,
 updated timestamptz not null default now());
create index products_site on public.products(site,env,updated desc);
create table public.store_orders(
 id uuid primary key default gen_random_uuid(),site uuid not null references public.sites,product uuid not null references public.products,
 title text not null,sku text not null,selection text not null,quantity integer not null check(quantity between 1 and 999),
 total numeric(18,2) not null,currency text not null,customer text not null check(length(trim(customer)) between 1 and 100),
 email text not null check(length(email)<=254 and email ~ '^[^ @]+@[^ @]+[.][^ @]+$'),delivery text not null check(length(trim(delivery)) between 1 and 500),
 status text not null default 'Requested' check(status in ('Requested','Confirmed','Shipped','Completed','Cancelled')),
 paid boolean not null default false,created timestamptz not null default now());
create index orders_site on public.store_orders(site,created desc);
create index orders_product on public.store_orders(product);
alter table public.products enable row level security;
alter table public.store_orders enable row level security;
revoke all on public.products,public.store_orders from anon,authenticated,public;
grant select,insert(site,env,title,category,description,currency,price,sale,images,variants,published),update(title,category,description,currency,price,sale,images,variants,published),delete on public.products to authenticated;
grant select,update(status,paid) on public.store_orders to authenticated;
create policy product_owner on public.products to authenticated using(gobase_private.owns_site(site)) with check(gobase_private.owns_site(site));
create policy order_owner on public.store_orders to authenticated using(gobase_private.owns_site(site)) with check(gobase_private.owns_site(site));

create function gobase_private.stock_guard() returns trigger language plpgsql set search_path='' as $$
declare v jsonb; seen text[]:='{}'; path text;
begin
 new.updated=clock_timestamp();
 if jsonb_typeof(new.variants)<>'array' or jsonb_array_length(new.variants) not between 1 and 100 then raise exception 'Use 1–100 variants';end if;
 foreach path in array new.images loop
 if path is null or path !~ ('^'||new.site::text||'/[a-f0-9-]{36}$') then raise exception 'Invalid product photo';end if;
 end loop;
 for v in select jsonb_array_elements(new.variants) loop
 if coalesce(v->>'sku','') !~ '^[a-zA-Z0-9_.-]{1,60}$' or lower(v->>'sku')=any(seen) or jsonb_typeof(v->'stock') is distinct from 'number' or (v->>'stock') !~ '^[0-9]{1,8}$' or length(v::text)>500 then raise exception 'Use distinct SKUs and whole stock quantities';end if;
 seen=array_append(seen,lower(v->>'sku'));
 end loop;
 if tg_op='UPDATE' and exists(select from public.store_orders o where o.product=new.id and o.status='Confirmed' and not exists(select from jsonb_array_elements(new.variants)x where x->>'sku'=o.sku)) then raise exception 'Keep SKUs with confirmed orders until shipped or cancelled'; end if;
 return new;
end $$;
create trigger stock_guard before insert or update on public.products for each row execute function gobase_private.stock_guard();

create function gobase_private.advance_order() returns trigger language plpgsql set search_path='' as $$
declare vs jsonb; idx int; amount int;
begin
 if new.status=old.status then return new;end if;
 if not ((old.status='Requested' and new.status in ('Confirmed','Cancelled')) or (old.status='Confirmed' and new.status in ('Shipped','Cancelled')) or (old.status='Shipped' and new.status='Completed')) then raise exception 'Invalid order change';end if;
 if new.status='Confirmed' or (new.status='Cancelled' and old.status='Confirmed') then
 select variants into vs from public.products where id=new.product for update;
 select n-1,(x->>'stock')::int into idx,amount from jsonb_array_elements(vs) with ordinality a(x,n) where x->>'sku'=new.sku;
 if idx is null then raise exception 'SKU missing. Restore it before confirming.';end if;
 amount=amount+case when new.status='Confirmed' then -new.quantity else new.quantity end;
 if amount<0 then raise exception 'Not enough stock to confirm';end if;
 update public.products set variants=jsonb_set(vs,array[idx::text,'stock'],to_jsonb(amount)) where id=new.product;
 end if;
 return new;
end $$;
create trigger order_transition before update on public.store_orders for each row execute function gobase_private.advance_order();

create function gobase_private.catalog(shop uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',s.name,'products',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'title',title,'category',category,'description',description,'currency',currency,'price',price,'sale',sale,'images',images,'variants',(select jsonb_agg(jsonb_build_object('sku',v->>'sku','size',v->>'size','color',v->>'color','available',(v->>'stock')::int>0)) from jsonb_array_elements(variants)v)) order by updated desc) from public.products p where p.site=s.id and p.env='Production' and p.published),'[]'::jsonb))
 from public.sites s where s.id=shop and 'store'=any(s.modules)
$$;
create function gobase_private.request_order(shop uuid,item uuid,code text,qty int,buyer text,contact text,address text) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.products; v jsonb; receipt uuid;
begin
 perform 1 from public.sites where id=shop and 'store'=any(modules) for update;
 if not found then raise exception 'Store unavailable';end if;
 if (select count(*) from public.store_orders where site=shop and created>now()-interval '1 minute')>=20 then raise exception 'Too many requests';end if;
 select * into p from public.products where id=item and site=shop and env='Production' and published for share;
 select x into v from jsonb_array_elements(p.variants)x where x->>'sku'=code;
 if v is null or qty not between 1 and 999 or (v->>'stock')::int<qty then raise exception 'Unavailable quantity';end if;
 insert into public.store_orders(site,product,title,sku,selection,quantity,total,currency,customer,email,delivery) values(shop,item,p.title,code,concat_ws(' / ',nullif(v->>'size',''),nullif(v->>'color','')),qty,qty*coalesce(p.sale,p.price),p.currency,trim(buyer),lower(trim(contact)),trim(address)) returning id into receipt;
 return receipt;
end $$;
create function public.catalog(shop uuid) returns jsonb language sql security invoker set search_path='' as $$select gobase_private.catalog(shop)$$;
create function public.request_order(shop uuid,item uuid,code text,qty int,buyer text,contact text,address text) returns uuid language sql security invoker set search_path='' as $$select gobase_private.request_order(shop,item,code,qty,buyer,contact,address)$$;
revoke all on function gobase_private.stock_guard(),gobase_private.advance_order(),gobase_private.catalog(uuid),public.catalog(uuid),public.request_order(uuid,uuid,text,int,text,text,text),gobase_private.request_order(uuid,uuid,text,int,text,text,text) from public,anon,authenticated;
grant execute on function gobase_private.catalog(uuid),public.catalog(uuid),public.request_order(uuid,uuid,text,int,text,text,text),gobase_private.request_order(uuid,uuid,text,int,text,text,text) to anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('catalog','catalog',true,5242880,array['image/png','image/jpeg','image/webp']);
create policy shop_photos on storage.objects to authenticated using(bucket_id='catalog' and gobase_private.owns_site(split_part(name,'/',1)::uuid)) with check(bucket_id='catalog' and gobase_private.owns_site(split_part(name,'/',1)::uuid));
create function gobase_private.shop_event() returns trigger language plpgsql security definer set search_path='' as $$
declare r jsonb; label text;
begin
 r=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 label=case when tg_table_name='products' then 'Product '||case tg_op when 'INSERT' then 'added' when 'DELETE' then 'deleted' else 'updated' end else 'Order · '||(r->>'status') end;
 insert into public.activity_log(workspace,actor,operation,target) select workspace,coalesce(auth.uid(),'00000000-0000-0000-0000-000000000000'::uuid),label,name||' / '||(r->>'title') from public.sites where id=(r->>'site')::uuid;
 return null;
end $$;
revoke all on function gobase_private.shop_event() from public,anon,authenticated;
create trigger product_event after insert or update or delete on public.products for each row execute function gobase_private.shop_event();
create trigger order_event after insert or update on public.store_orders for each row execute function gobase_private.shop_event();
