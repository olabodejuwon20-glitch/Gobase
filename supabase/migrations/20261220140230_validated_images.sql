-- Original bytes are private. Only the uploader can read or discard them.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('image-inbox','image-inbox',false,5242880,array['image/png','image/jpeg','image/webp']);

create policy image_inbox_owner on storage.objects for all to authenticated
using (bucket_id='image-inbox' and split_part(name,'/',1)=auth.uid()::text)
with check (bucket_id='image-inbox' and split_part(name,'/',1)=auth.uid()::text
  and (select gobase_private.session_verified())
  and case when split_part(name,'/',2) ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    then gobase_private.owns_site(split_part(name,'/',2)::uuid)
      or gobase_private.can_edit(split_part(name,'/',2)::uuid,
        case when split_part(name,'/',3)='catalog' then 'store' else 'media' end)
    else false end);

-- Recheck current site rights at processing time, including revoked access.
create function public.can_process_image(shop uuid, destination text)
returns boolean language sql stable security invoker set search_path='' as $$
  select destination in ('catalog','gobase') and gobase_private.session_verified()
    and (gobase_private.owns_site(shop) or gobase_private.can_edit(shop,
      case when destination='catalog' then 'store' else 'media' end))
$$;
revoke all on function public.can_process_image(uuid,text) from public, anon;
grant execute on function public.can_process_image(uuid,text) to authenticated;

create policy processed_images_insert on storage.objects as restrictive
for insert to authenticated, anon with check (bucket_id not in ('catalog','gobase'));
create policy processed_images_update on storage.objects as restrictive
for update to authenticated, anon using (bucket_id not in ('catalog','gobase'))
with check (bucket_id not in ('catalog','gobase'));
