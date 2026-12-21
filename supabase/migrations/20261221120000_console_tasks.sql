create table gobase_private.console_tasks (
 id uuid primary key default gen_random_uuid(),
 actor uuid not null, sid text not null,
 task text not null check(task in ('report','diagnostics','retry')),
 message_id uuid, scheduled timestamptz, audience text,
 created timestamptz not null default now(), finished timestamptz,
 outcome text, result jsonb
);
alter table gobase_private.console_tasks enable row level security;
revoke all on gobase_private.console_tasks from public,anon,authenticated;
create index console_task_history on gobase_private.console_tasks(actor,created desc);

create function public.console_task(command text, ref uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 snapshot jsonb:=public.founder_snapshot();
 uid uuid:=auth.uid();
 session_ref text:=auth.jwt()->>'session_id';
 t gobase_private.console_tasks%rowtype;
 msg gobase_private.order_email_outbox%rowtype;
 history jsonb;
 queue jsonb;
begin
 if snapshot is null or snapshot ? 'challenge' or uid is null or session_ref is null then
   raise insufficient_privilege;
 end if;
 if command in ('report','diagnostics','retry') then
   if command='retry' then
     select * into strict msg from gobase_private.order_email_outbox where id=ref
       and lease is null and sent_at is null and available_at>now()
       and first_attempt>now()-interval '23 hours' and created>now()-interval '7 days';
   end if;
   insert into gobase_private.console_tasks(actor,sid,task,message_id,scheduled,audience)
   values(uid,session_ref,command,msg.id,msg.available_at,msg.kind) returning * into t;
 elsif command in ('approve','cancel') then
   select * into strict t from gobase_private.console_tasks
   where actor=uid and sid=session_ref and id=ref and finished is null
     and created>clock_timestamp()-interval '2 minutes' for update;
   t.outcome:='Cancelled';
   if command='approve' then
     t.outcome:='Completed';
     if t.task='retry' then
       if not exists (select 1 from jsonb_array_elements(auth.jwt()->'amr') a
         where a->>'method'='totp' and to_timestamp((a->>'timestamp')::double precision)
           >=date_trunc('second',t.created)) then raise insufficient_privilege; end if;
       update gobase_private.order_email_outbox set available_at=now()
       where id=t.message_id and available_at=t.scheduled and available_at>now()
         and kind=t.audience and lease is null and sent_at is null
         and first_attempt>now()-interval '23 hours' and created>now()-interval '7 days';
       t.outcome:=case when found then 'Queued for worker' else 'Skipped · queue changed' end;
     elsif t.task='report' then
       t.result:=jsonb_build_object('Users',snapshot->'users','Workspaces',snapshot->'workspaces',
       'Websites',snapshot->'websites','New websites in 7 days',(select sum(n::int) from jsonb_array_elements_text(snapshot->'week') n),
       'Privacy requests',snapshot->'reviews');
     elsif t.task='diagnostics' then
       select jsonb_build_object('Unsent',count(*),'Leased',count(*) filter(where lease is not null),
       'Outside retry window',count(*) filter(where first_attempt<=now()-interval '23 hours' or created<=now()-interval '7 days'),
       'Due for worker',count(*) filter(where available_at<=now() and created>now()-interval '7 days'
         and (first_attempt is null or first_attempt>now()-interval '23 hours'))) into t.result
       from gobase_private.order_email_outbox where sent_at is null;
     end if;
   end if;
   update gobase_private.console_tasks set finished=clock_timestamp(),outcome=t.outcome,result=t.result where id=t.id;
 elsif command is distinct from 'list' then raise exception 'Unsupported command';
 end if;
 select jsonb_agg(r order by r.created desc) into history from (
   select id,task,created,finished,scheduled,audience,left(message_id::text,8) message,
     created+interval '2 minutes' expires,result,
     coalesce(outcome,case when created<=now()-interval '2 minutes' then 'Expired'
     when sid=session_ref then 'Awaiting approval' else 'Other session' end) status
   from gobase_private.console_tasks where actor=uid order by created desc limit 30
 ) r;
 select jsonb_agg(q) into queue from (
   select id,kind,available_at from gobase_private.order_email_outbox
   where lease is null and sent_at is null and available_at>now()
     and first_attempt>now()-interval '23 hours' and created>now()-interval '7 days'
   order by available_at limit 20
 ) q;
 return jsonb_build_object('history',history,'queue',queue);
end $$;
revoke all on function public.console_task(text,uuid) from public,anon;
grant execute on function public.console_task(text,uuid) to authenticated;
