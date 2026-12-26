"""Encrypted PostgreSQL and Supabase Storage export to a private S3-compatible bucket."""
import base64,datetime,hashlib,io,json,os,pathlib,subprocess,tarfile,tempfile,urllib.parse,urllib.request
def required(name):
    value=os.environ.get(name,"").strip()
    if not value:raise RuntimeError("Missing "+name)
    return value
def command(args,**kwargs):
    return subprocess.run(args,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,**kwargs).stdout
def digest(path):
    with open(path,"rb") as stream:return hashlib.file_digest(stream,"sha256").hexdigest()
def main():
    db=urllib.parse.urlsplit(required("BACKUP_DATABASE_URL"))
    if db.scheme not in ("postgres","postgresql") or not db.hostname or not db.password:raise ValueError()
    if db.query:raise ValueError("Use the session pooler connection without URL parameters")
    origin=required("BACKUP_SUPABASE_URL").rstrip("/")
    if urllib.parse.urlsplit(origin).hostname!="ofhpgmtsndipbqcifekl.supabase.co":raise ValueError("Unexpected production project")
    service=required("BACKUP_SUPABASE_SERVICE_KEY")
    bucket=required("BACKUP_BUCKET")
    prefix=required("BACKUP_PREFIX").strip("/")
    if not prefix or any(x in prefix for x in ["..","?","#"]):raise ValueError()
    endpoint=os.environ.get("BACKUP_S3_ENDPOINT","")
    if endpoint and urllib.parse.urlsplit(endpoint).scheme!="https":raise ValueError()
    aws=["aws"]+(["--endpoint-url",endpoint] if endpoint else [])
    stamp=datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    def api(path,payload=None):
        body=json.dumps(payload).encode() if payload is not None else None
        req=urllib.request.Request(origin+path,data=body,headers={"apikey":service,"Authorization":"Bearer "+service,"Content-Type":"application/json"})
        with urllib.request.urlopen(req,timeout=90) as res:return res.read()
    with tempfile.TemporaryDirectory(prefix="gobase-backup-") as temp:
        work=pathlib.Path(temp)
        key=work/"recipient.asc"
        key.write_text(required("BACKUP_PUBLIC_KEY"))
        os.chmod(key,0o600)
        def encrypt(target):
            return subprocess.Popen(["gpg","--batch","--trust-model","always","--recipient-file",str(key),"--output",str(target),"--encrypt"],stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        env=os.environ.copy()
        env.update(PGHOST=db.hostname,PGPORT=str(db.port or 5432),PGDATABASE=urllib.parse.unquote(db.path.lstrip("/")),PGUSER=urllib.parse.unquote(db.username),PGPASSWORD=urllib.parse.unquote(db.password),PGSSLMODE="verify-full",PGSSLROOTCERT="/etc/ssl/certs/ca-certificates.crt",PGOPTIONS="-c default_transaction_read_only=on")
        dump=work/"database.dump.gpg"
        writer=encrypt(dump)
        with tempfile.TemporaryFile() as errors:
            pg=subprocess.Popen(["docker","run","--rm","-i",*sum([["--env",k]for k in ["PGHOST","PGPORT","PGDATABASE","PGUSER","PGPASSWORD","PGSSLMODE","PGSSLROOTCERT","PGOPTIONS"]],[]),"postgres:17-alpine","pg_dump","--format=custom","--no-owner","--no-privileges",*sum([["--schema",s]for s in ["public","gobase_private","auth","storage","supabase_migrations"]],[])],env=env,stdout=writer.stdin,stderr=errors)
            writer.stdin.close()
            pg_status=pg.wait(); encryption_status=writer.wait()
            if pg_status!=0 or encryption_status!=0:raise RuntimeError("Encrypted database export failed")
        media=work/"storage.tar.gpg"
        writer=encrypt(media)
        count=0
        objects=[]
        buckets=json.loads(api("/storage/v1/bucket"))
        def add(archive,name,body):
            entry=tarfile.TarInfo(name);entry.size=len(body);entry.mode=0o600
            archive.addfile(entry,io.BytesIO(body))
        try:
            with tarfile.open(fileobj=writer.stdin,mode="w|") as archive:
                add(archive,"buckets.json",json.dumps(buckets).encode())
                for b in buckets:
                    bid=urllib.parse.quote(b["id"],safe="")
                    pending=[""]
                    while pending:
                        folder=pending.pop()
                        offset=0
                        while True:
                            batch=json.loads(api("/storage/v1/object/list/"+bid,{"prefix":folder,"limit":100,"offset":offset,"sortBy":{"column":"name","order":"asc"}}))
                            if not isinstance(batch,list):raise RuntimeError("Storage listing failed")
                            for item in batch:
                                name=folder+item["name"]
                                if item.get("id") is None:
                                    pending.append(name+"/");continue
                                data=api("/storage/v1/object/authenticated/"+bid+"/"+urllib.parse.quote(name,safe="/"))
                                if len(data)!=int(item["metadata"]["size"]):raise RuntimeError("File changed during backup")
                                file="objects/"+str(count)
                                add(archive,file,data)
                                objects.append({"bucket":b["id"],"name":name,"archive":file,"sha256":hashlib.sha256(data).hexdigest(),"metadata":item})
                                count+=1
                            if len(batch)<100:break
                            offset+=len(batch)
                add(archive,"objects.json",json.dumps(objects).encode())
            writer.stdin.close()
            if writer.wait()!=0:raise RuntimeError("File encryption failed")
        except BaseException:
            writer.stdin.close();writer.kill();writer.wait();raise
        receipt={"version":1,"captured":stamp,"objects":count,"git_commit":os.environ.get("GITHUB_SHA"),"files":[]}
        for file in [dump,media]:
            target="s3://"+bucket+"/"+prefix+"/"+stamp+"/"+file.name
            sha=digest(file)
            command(aws+["s3","cp",str(file),target,"--only-show-errors"])
            with tempfile.TemporaryFile() as err:
                verify=subprocess.Popen(aws+["s3","cp",target,"-","--only-show-errors"],stdout=subprocess.PIPE,stderr=err)
                actual=hashlib.file_digest(verify.stdout,"sha256").hexdigest()
                verify.stdout.close()
                if verify.wait()!=0 or actual!=sha:raise RuntimeError("Independent backup readback failed")
            receipt["files"].append({"name":file.name,"sha256":sha,"bytes":file.stat().st_size})
        result=work/"receipt.json";result.write_text(json.dumps(receipt,indent=2))
        command(aws+["s3","cp",str(result),"s3://"+bucket+"/"+prefix+"/"+stamp+"/receipt.json","--only-show-errors"])
        print("Encrypted backup uploaded and read back successfully. Files:",count)
if __name__=="__main__":
    os.umask(0o077)
    try:main()
    except Exception:
        print("Backup failed. Check credentials, provider availability and object changes. No private data is logged.")
        raise SystemExit(1)
