# V1 offline recovery drill

Only use packages from trusted operators. They contain SQL migrations and private records. Never put archives, recipient files or keys in Git or Actions artifacts.

1. Prepare a private directory outside the checkout with recipient.asc (an OpenPGP public recipient with an encryption subkey) and a build directory. Protect the corresponding private key separately.
2. Run snapshot.sql with the public key substituted for PUBLIC_KEY_HERE via the trusted database connection. Base64-decode the single archive field into build/current.pgp. One statement captures the application tables, account references, and storage metadata. Abort on truncation.
3. With the matching GPG keyring available run `python3 scripts/recovery/drill.py pack /secure/build/current.pgp /secure/backup.gpg` from the matching checkout. Only public catalog objects in the GoBase production project are supported. Packing fails on unexpected buckets or ETag mismatches. External website assets remain with their hosts.
4. Import the separately held recovery key into an isolated keyring. Use a local Docker daemon with postgres:16-alpine available and run `python3 scripts/recovery/drill.py restore /secure/backup.gpg`. The script uses an offline temporary database with in-memory volumes, checks every restored application row, restores object bytes and checks their digests, and verifies anonymous and owner isolation. The container is removed at exit.

The drill uses Auth identity references and test Storage tables. Managed Auth passwords, MFA secrets, sessions, platform settings and hosted bucket provisioning require separate provider recovery. Never use the test authentication schema for a live service. This is a point-in-time drill. Set independent storage, retention and recurring backup objectives before launch.
