alter table public.workspaces add column mode text not null default 'Business owner' check(mode in ('Business owner','Developer','Agency'));
grant insert(mode),update(mode) on public.workspaces to authenticated;
alter table public.access add column role text not null default 'Viewer' check(role in ('Viewer','Client admin','Content editor'));
grant insert(role),update(role) on public.access to authenticated;
create policy manage_roles on public.access for update to authenticated using(gobase_private.owns_site(site)) with check(gobase_private.owns_site(site));
alter table public.sites add column client text not null default '' check(length(client)<=80),add column public_content boolean not null default false;
grant insert(client),update(client,public_content) on public.sites to authenticated;

create function gobase_private.can_edit(s uuid,k text) returns boolean language sql stable security definer set search_path='' as $$
select exists(select from public.access a where a.site=s and a.member=auth.uid() and
 ((a.role='Client admin' and k in ('entry','media','collection','record','form','submission','store')) or
 (a.role='Content editor' and k in ('entry','media'))))
$$;
revoke all on function gobase_private.can_edit(uuid,text) from public,anon;
grant execute on function gobase_private.can_edit(uuid,text) to authenticated;
create policy client_inbox on public.items for select to authenticated using(kind='submission' and gobase_private.can_edit(site,kind));
create policy client_create on public.items for insert to authenticated with check(kind<>'submission' and gobase_private.can_edit(site,kind));
create policy client_edit on public.items for update to authenticated using(kind<>'submission' and gobase_private.can_edit(site,kind)) with check(kind<>'submission' and gobase_private.can_edit(site,kind));
create policy client_delete on public.items for delete to authenticated using(gobase_private.can_edit(site,kind));
create policy client_products on public.products to authenticated using(gobase_private.can_edit(site,'store')) with check(gobase_private.can_edit(site,'store'));
create policy client_orders on public.store_orders to authenticated using(gobase_private.can_edit(site,'store')) with check(gobase_private.can_edit(site,'store'));
create policy client_files on storage.objects to authenticated using(
 case when bucket_id in ('catalog','gobase') and split_part(name,'/',1) ~ '^[0-9a-f-]{36}$' then
 gobase_private.can_edit(split_part(name,'/',1)::uuid,case when bucket_id='catalog' then 'store' else 'media' end) else false end);
create function gobase_private.site_content(shop uuid) returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('name',s.name,'entries',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'title',i.title,'slug',i.data->>'slug','body',i.data->>'body','updated',i.updated) order by i.updated desc)
 from public.items i where i.site=s.id and i.kind='entry' and i.env='Production' and i.published),'[]'::jsonb))
 from public.sites s where s.id=shop and s.public_content and 'entry'=any(s.modules)
$$;
create function public.site_content(shop uuid) returns jsonb language sql stable security invoker set search_path='' as $$select gobase_private.site_content(shop)$$;
revoke all on function gobase_private.site_content(uuid),public.site_content(uuid) from public;
grant execute on function gobase_private.site_content(uuid),public.site_content(uuid) to authenticated,anon;
