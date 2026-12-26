#!/usr/bin/env bash
set -euo pipefail
umask 077
repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
out=$(mktemp -d "${TMPDIR:-/tmp}/gobase-restore.XXXXXX")
suffix=$(basename "$out" | cut -d. -f2)
source_db=gobase-restore-source-$suffix
target_db=gobase-restore-target-$suffix
trap 'docker stop "$source_db" "$target_db" >/dev/null 2>&1 || true' EXIT
for container in "$source_db" "$target_db"; do
  docker run -d --rm --network none --name "$container" -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine >/dev/null
  for ((i=0;i<25;i++)); do
    if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1 && docker exec "$container" psql -U postgres -tAc 'select 1' >/dev/null 2>&1; then break; fi
    sleep 1
  done
  docker exec "$container" psql -U postgres -v ON_ERROR_STOP=1 -q -c "create role anon; create role authenticated"
done
psql_source() { docker exec -i "$source_db" psql -U postgres -q -v ON_ERROR_STOP=1 "$@"; }
psql_target() { docker exec -i "$target_db" psql -U postgres -q -v ON_ERROR_STOP=1 "$@"; }
psql_source <<'SQL'
create schema auth;
create table auth.mfa_factors(user_id uuid, status text,id uuid);
create table auth.sessions(id uuid,user_id uuid,aal text,factor_id uuid,not_after timestamptz,oauth_client_id uuid);
create function auth.jwt() returns jsonb language sql stable as $$ select '{"aal":"aal1"}'::jsonb $$;
create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz,banned_until timestamptz,created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
grant usage on schema auth to authenticated;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,created_at timestamptz,updated_at timestamptz);
alter table storage.objects enable row level security;
SQL
for migration in "$repo"/supabase/migrations/*.sql; do psql_source < "$migration"; done
psql_source <<'SQL'
insert into auth.users values ('00000000-0000-4000-8000-000000000001','owner@example.test',now());
set test.uid='00000000-0000-4000-8000-000000000001';
insert into workspaces(id,name) values ('10000000-0000-4000-8000-000000000001','Restore drill');
insert into sites(id,workspace,name,domain,platform,modules)
values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Restore fixture','restore.example.test','GoBase',array['form','media','entry']);
insert into items(id,site,env,kind,title,data,published)
values ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Production','form','Enquiry','{"fields":[{"name":"Name","type":"text","required":true}],"message":"Received"}',true);
select website_request('30000000-0000-4000-8000-000000000001','{"Name":"Example visitor"}');
insert into storage.objects values ('gobase','20000000-0000-4000-8000-000000000001/Production/fixture.jpg');
SQL
mkdir -p "$out/source-objects" "$out/restored-objects"
cp "$repo/examples/fieldwork-garden-demo/planting.jpg" "$out/source-objects/fixture.jpg"
start=$(date +%s)
docker exec "$source_db" pg_dump -U postgres -Fc --no-owner >"$out/database.dump"
tar -C "$out/source-objects" -cf "$out/objects.tar" .
docker exec -i "$target_db" pg_restore -U postgres -d postgres --no-owner --exit-on-error <"$out/database.dump"
tar -C "$out/restored-objects" -xf "$out/objects.tar"
cmp "$out/source-objects/fixture.jpg" "$out/restored-objects/fixture.jpg"
psql_target -At -c "set role anon; select title from public.items limit 1;" >"$out/unexpected-anonymous-read" 2>&1 && { echo "Anonymous private read was unexpectedly accepted." >&2; exit 1; }
grep -q "permission denied" "$out/unexpected-anonymous-read"
counts=$(psql_target -At -c "select (select count(*) from public.items where kind='submission'),(select count(*) from storage.objects),(select count(*) from pg_policies where schemaname in ('public','storage'));")
source_counts=$(psql_source -At -c "select (select count(*) from public.items where kind='submission'),(select count(*) from storage.objects),(select count(*) from pg_policies where schemaname in ('public','storage'));")
test "$counts" = "$source_counts"
test "$(psql_target -At -c "set role anon; select coalesce(website_request('30000000-0000-4000-8000-000000000001')->>'title','missing');")" = "Enquiry"
printf 'Local PostgreSQL 16 restore passed in %s seconds (submissions|media metadata|policies: %s). Media byte comparison passed.\n' "$(( $(date +%s)-start ))" "$counts"
