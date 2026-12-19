create function public.site_summary() returns table(site_id uuid, replies bigint, last_change timestamptz, connection text)
language sql stable security invoker set search_path='' as $$
 select s.id,count(i.id) filter(where i.kind='submission' and i.updated>=now()-interval '7 days'),greatest(s.created,max(i.updated)),
 (select x.title from public.items x where x.site=s.id and x.kind='sync' and x.env='Production' order by updated desc limit 1)
 from public.sites s left join public.items i on i.site=s.id group by s.id
$$;
revoke execute on function public.site_summary() from public,anon;
grant execute on function public.site_summary() to authenticated;
