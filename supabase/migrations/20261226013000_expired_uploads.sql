-- Storage owns the files. Only the cleanup worker can list deletion candidates.
create function public.expired_image_uploads() returns table(name text, touched timestamptz)
language sql stable security invoker set search_path='' as $$
  select o.name,greatest(o.created_at,o.updated_at) as touched
  from storage.objects o
  where o.bucket_id='image-inbox'
    and greatest(o.created_at,o.updated_at)<now()-interval '24 hours'
    and o.name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}/(catalog|gobase)/(Production|Development|Staging)/[a-f0-9-]{36}$'
  order by touched,o.name limit 100
$$;
revoke all on function public.expired_image_uploads() from public,anon,authenticated;
do $$begin
 if exists(select from pg_roles where rolname='service_role') then
   grant execute on function public.expired_image_uploads() to service_role;
 end if;
end$$;
notify pgrst,'reload schema';
