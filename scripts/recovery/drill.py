"""Package an encrypted SQL snapshot and public catalog media, or rehearse an archive offline."""
import base64, hashlib, json, os, pathlib, re, secrets, subprocess, sys, time, urllib.request
from pathlib import Path
os.umask(0o077)
root=Path(__file__).resolve().parents[2]
def run(*args, data=None):
    p=subprocess.run(args,input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    if p.returncode: raise RuntimeError(f"{args[0]} failed (exit {p.returncode})")
    return p.stdout

def decrypt(path):
    return run("gpg","--batch","--decrypt",path)
def validate(s):
    if sorted(k for k in s if k.startswith(('public.','gobase_private.')))!=sorted(s['relations']):
        raise ValueError('Incomplete application table inventory')
    for x in s['storage.objects']:
        if x['bucket_id']!='catalog' or not re.fullmatch('[a-f0-9-]{36}/[a-f0-9-]{36}',x['name']):
            raise ValueError('Requires an authorized private storage exporter')
def pack(snapshot,output):
    raw=decrypt(snapshot)
    s=json.loads(raw)
    validate(s)
    media={}
    for item in s['storage.objects']:
        name=item['name']
        with urllib.request.urlopen('https://ofhpgmtsndipbqcifekl.supabase.co/storage/v1/object/public/catalog/'+name,timeout=30) as response:
            body=response.read()
        m=item['metadata']
        if len(body)!=int(m['size']) or hashlib.md5(body,usedforsecurity=False).hexdigest()!=m['eTag'].strip('"'):
            raise ValueError('Catalog file differs from captured metadata')
        media[name]=[hashlib.sha256(body).hexdigest(),base64.b64encode(body).decode()]
    sql=[p.read_text() for p in sorted((root/'supabase/migrations').glob('*.sql'))]
    package=json.dumps(dict(snapshot=raw.decode(),migrations=sql,media=media))
    run('gpg','--batch','--trust-model','always','--recipient-file',Path(snapshot).parent.parent/'recipient.asc','--output',output,'--encrypt',data=package.encode())
    print('Encrypted package ready')

def restore(path):
    start=time.monotonic()
    pkg=json.loads(decrypt(path))
    s=json.loads(pkg['snapshot'])
    validate(s)
    db='gb-drill-'+secrets.token_hex(5)
    run('docker','run','--network','none','--log-driver','none','--tmpfs','/var/lib/postgresql/data:rw,size=512m','--tmpfs','/media:rw,size=64m','--rm','--name',db,'-de','POSTGRES_HOST_AUTH_METHOD=trust','postgres:16-alpine')
    try:
        def execute(*args,data=None):return run('docker','exec','-i',db,*args,data=data)
        def sql(statement):
            return execute('psql','-U','postgres','-qAtX','-v','ON_ERROR_STOP=1',data=statement.encode()).decode().strip()
        for _ in range(50):
            try:execute('pg_isready','-h','127.0.0.1','-U','postgres');break
            except RuntimeError:time.sleep(.3)
        sql('create role anon;create role authenticated;'+Path(__file__).with_name('fixture.sql').read_text())
        for migration in pkg['migrations']:sql(migration)
        # Restore data only into this new disposable database. Leave FK checks enabled.
        stmt="begin;create temp table snap as select convert_from(decode('"+pkg['snapshot'].encode().hex()+"','hex'),'UTF8')::jsonb as j;"
        tables=['auth.users']+[k for k in s if k in s['relations']]
        order=['public.workspaces','public.sites','public.items','public.catalog_imports','public.products','public.store_orders']
        tables=['auth.users']+order+sorted(set(tables)-set(order)-{'auth.users'})
        for t in tables:
            if not re.fullmatch('(auth|public|gobase_private)\\.[a-z_]+',t):raise ValueError()
            stmt+=f"""alter table {t} disable trigger user;
            delete from {t};
            insert into {t} select * from jsonb_populate_recordset(null::{t},(select j->'{t}' from snap));
            alter table {t} enable trigger user;
            do $$begin if exists((select to_jsonb(r) from {t} r except all select jsonb_array_elements(j->'{t}') from snap)
            union all (select jsonb_array_elements(j->'{t}') from snap except all select to_jsonb(r) from {t} r))
            then raise exception 'mismatch'; end if; end$$;"""
        sql(stmt+'commit;')
        for i,item in enumerate(s['storage.objects']):
            digest,encoded=pkg['media'][item['name']]
            dest='/media/'+str(i)
            execute('tee',dest,data=base64.b64decode(encoded))
            if execute('sha256sum',dest).decode().split()[0]!=digest:raise ValueError('Object mismatch')
        if sql("select has_table_privilege('anon','public.sites','select')")!='f':raise ValueError()
        allowed=sql("""insert into auth.sessions(id,user_id,aal) select gen_random_uuid(),owner,'aal1' from workspaces limit 1;
        select set_config('test.uid',user_id::text,false) from auth.sessions;
        create or replace function auth.jwt() returns jsonb language sql stable security definer as $$select jsonb_build_object('session_id',id,'aal','aal1') from auth.sessions limit 1$$;
        create temporary table expected as select id from sites where workspace in(select id from workspaces where owner=auth.uid()) or id in(select site from access where member=auth.uid());
        grant select on expected to authenticated;
        select count(*)>(select count(*) from expected) from sites;
        set role authenticated;
        select count(*)>0 and count(*)=(select count(*) from expected) and bool_and(id in(select id from expected)) from sites;""").splitlines()
        if allowed[-2:]!=['t','t']:raise RuntimeError('Isolation check failed')
        print(json.dumps(dict(captured=s['captured_at'],tables=len(tables)-1,rows=sum(len(s[k]) for k in s['relations']),identities=len(s['auth.users']),files=len(pkg['media']),seconds=round(time.monotonic()-start,2),isolation='passed')))
    finally:run('docker','rm','-f',db)
if __name__=='__main__':
    if sys.argv[1]=='pack':pack(*sys.argv[2:])
    elif sys.argv[1]=='restore':restore(sys.argv[2])
