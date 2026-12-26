"""Exercise encryption, private-file export, remote readback and failure handling without services."""
import importlib.util,json,os,pathlib,subprocess,tempfile,unittest
from unittest.mock import patch
spec=importlib.util.spec_from_file_location("daily",pathlib.Path(__file__).resolve().parents[1]/"scripts/recovery/daily.py")
daily=importlib.util.module_from_spec(spec);spec.loader.exec_module(daily)
class BackupTest(unittest.TestCase):
 def test_encryption_and_remote_readback(self):
  with tempfile.TemporaryDirectory() as root:
   root=pathlib.Path(root);keys=root/"keys";keys.mkdir(mode=0o700)
   env=dict(os.environ,GNUPGHOME=str(keys))
   def run(*cmd):return subprocess.run(cmd,env=env,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE).stdout
   run("gpg","--batch","--pinentry-mode","loopback","--passphrase","","--quick-generate-key","GoBase synthetic backup","rsa2048","encr","0")
   # pgcrypto requires a subkey, while GPG can use this encryption-only primary key.
   public=run("gpg","--armor","--export").decode()
   fake=root/"docker";fake.write_text("#!/usr/bin/env python3\nimport sys\nsys.stdout.buffer.write(b'synthetic PostgreSQL dump')\n");fake.chmod(0o700)
   settings=dict(env,PATH=str(root)+os.pathsep+env["PATH"],BACKUP_DATABASE_URL="postgres://fixture:fixture@db.example.test/postgres",BACKUP_SUPABASE_URL="https://ofhpgmtsndipbqcifekl.supabase.co",BACKUP_SUPABASE_SERVICE_KEY="fixture-service",BACKUP_BUCKET="fixture-bucket",BACKUP_PREFIX="gobase/v1",BACKUP_PUBLIC_KEY=public)
   remote={}
   original=daily.subprocess.Popen
   corrupt=[False]
   class Blob:
    def __enter__(self):return self
    def __exit__(self,*_):pass
    def read(self):return self.body
   def api(req,**kwargs):
    self.assertEqual(req.headers["Authorization"],"Bearer fixture-service")
    blob=Blob()
    if req.full_url.endswith("/bucket"):body=[{"id":"gobase","public":False}]
    elif "/object/list/" in req.full_url:body=[{"id":"fixture","name":"photo.jpg","metadata":{"size":7}}]
    else:blob.body=b"private";return blob
    blob.body=json.dumps(body).encode();return blob
   def command(args,**kw):
    source,target=args[-3:-1] if args[-1]=="--only-show-errors" else ("","")
    remote[target]=pathlib.Path(source).read_bytes()
    return b""
   def popen(args,**kw):
    if args[0]=="aws":
     target=args[3]
     self.assertIn(target,remote)
     return original(["python3","-c","import sys;sys.stdout.buffer.write(bytes.fromhex(sys.argv[1]))",(b"corrupt" if corrupt[0] else remote[target]).hex()],**kw)
    return original(args,**kw)
   with patch.dict(os.environ,settings,clear=True),patch.object(daily.urllib.request,"urlopen",api),patch.object(daily,"command",command),patch.object(daily.subprocess,"Popen",popen):
    daily.main()
   corrupt[0]=True
   with patch.dict(os.environ,settings,clear=True),patch.object(daily.urllib.request,"urlopen",api),patch.object(daily,"command",command),patch.object(daily.subprocess,"Popen",popen):
    with self.assertRaisesRegex(RuntimeError,"readback failed"):daily.main()
   self.assertEqual(len(remote),3)
   for name,data in remote.items():
    if name.endswith(".gpg"):
     self.assertNotIn(b"private",data)
     plain=subprocess.run(["gpg","--batch","--decrypt"],env=env,input=data,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE).stdout
     self.assertIn(b"private" if "storage" in name else b"synthetic PostgreSQL",plain)
if __name__=="__main__":unittest.main()
