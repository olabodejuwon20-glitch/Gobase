-- A verified authenticator requires a second factor for private GoBase data.
create function gobase_private.session_verified() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2', false)
    or not exists (select 1 from auth.mfa_factors
                   where user_id = auth.uid() and status = 'verified')
$$;
revoke execute on function gobase_private.session_verified() from public, anon;
grant execute on function gobase_private.session_verified() to authenticated;

do $$
declare relation text;
begin
  foreach relation in array array['workspaces','sites','access','activity_log','items',
    'products','store_orders','catalog_imports','store_email_settings']
  loop
    execute format('create policy require_second_factor on public.%I as restrictive
      for all to authenticated using ((select gobase_private.session_verified()))
      with check ((select gobase_private.session_verified()))',relation);
  end loop;
end $$;

create policy gobase_second_factor on storage.objects as restrictive
  for all to authenticated using (
    bucket_id not in ('gobase','catalog') or (select gobase_private.session_verified())
  ) with check (
    bucket_id not in ('gobase','catalog') or (select gobase_private.session_verified())
  );

create or replace function gobase_private.redeem(code uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  if not gobase_private.session_verified() then
    raise exception 'Verify your authenticator before accepting an invitation';
  end if;
  update public.access set member=auth.uid() where id=code and member is null and expires>now()
    and email=(select lower(u.email) from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null)
    returning site into result;
  if result is null then raise exception 'Invalid or expired invitation. Confirm the invited email first.'; end if;
  return result;
end $$;
