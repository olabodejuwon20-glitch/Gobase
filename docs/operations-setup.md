# GoBase operations setup

Sentry, Better Stack and an independent storage account need provider access before activation. Existing GitHub availability checks continue to run. No provider account, billing subscription or paid plan has been created by this change.

## Sentry

Create a GoBase Next.js project in your Sentry organization. Add the project DSN as NEXT_PUBLIC_SENTRY_DSN and SENTRY_DSN in Vercel production. The DSN is a public ingestion address. For readable production stack traces, add SENTRY_ORG, SENTRY_PROJECT and a build token as SENTRY_AUTH_TOKEN. Use a token limited to the organization's source-map upload workflow. Keep the token in Vercel secrets.

The integration captures browser, server and edge exceptions, plus API 5xx responses correlated with GoBase request IDs. A whitelist removes error messages, request payloads, user details, breadcrumbs and extra context before transmission. Replay and performance tracing are disabled. AI inputs and outputs are excluded. This reduces diagnostic detail intentionally. Review error scrubbing with the project owner before expanding collection.

Rebuild after setting DSNs. Send a synthetic test event from an authenticated operator environment and confirm its event ID in Sentry. This is required before calling monitoring active. No public error-trigger route is provided. Source maps upload only when the build token is present.

## Independent uptime

Create or use a Better Stack Uptime account and confirm olabodejuwon20@gmail.com as an alert recipient. Supply a token that can read and create monitors in the intended team. Store it as BETTERSTACK_API_TOKEN in a local ignored secret environment. Run scripts/ops/uptime.mjs with that environment. It creates four public HTTPS status monitors, requests a 60-second interval with failure and recovery confirmation periods, and leaves existing matching monitors unchanged. The provider may require a different interval for the chosen plan. Review existing monitors, incident settings and email recipients.

Test a separate monitor pointed at a deliberately absent GoBase path. Confirm both the incident email and recovery before removing that test monitor. Do not interrupt production. Existing GitHub failure notifications remain a working alert channel.

## Recurring encrypted backups

Use a private S3 or R2 bucket dedicated to GoBase recovery. Restrict its credential to listing and reading/writing the backup prefix. No delete permission is needed by this workflow. Select the region and retention with the owner. Consider a 30-day starting retention and configure it at the bucket after approval.

Create the GitHub environment production-backups, restrict it to main and set these environment secrets.

| Secret | Access |
| --- | --- |
| BACKUP_DATABASE_URL | Supabase direct or session-pooler PostgreSQL connection with read access to public, gobase_private, auth, storage and supabase_migrations. No schema changes or writes are performed. Avoid transaction pooling. |
| BACKUP_SUPABASE_SERVICE_KEY | Separate Supabase server key capable of enumerating buckets and downloading private objects. Never expose it to browsers or logs. |
| BACKUP_ACCESS_KEY_ID | Dedicated S3-compatible credential |
| BACKUP_SECRET_ACCESS_KEY | Matching S3-compatible secret |

Set environment variables BACKUP_BUCKET, BACKUP_REGION (AWS region or auto for R2), BACKUP_S3_ENDPOINT (R2 HTTPS endpoint, leave empty for AWS) and BACKUP_PUBLIC_KEY (armored OpenPGP public recipient). The connection URL must contain no query parameters. The worker requires verified TLS using the standard certificate trust store. PostgreSQL 17 pg_dump requires a server version of 17 or earlier.

Keep the corresponding decryption key in a separate protected recovery vault. GitHub receives only the public encryption recipient. Do not create a new recipient unless its private key is backed up and verified independently.

Set the repository variable GOBASE_BACKUPS_ENABLED to true only after adding the configuration and verifying the first manual run. The scheduled job runs daily at 02:37 UTC. The first manual run can use the same variable. Failures fail the GitHub job and use the established notification settings. No plaintext dump is uploaded as an Actions artifact.

Each run streams pg_dump into OpenPGP encryption, downloads all Supabase Storage buckets with server authorization into a separately encrypted tar archive and writes a checksum receipt. It uploads the two encrypted files to an independent store and downloads them again to verify hashes. The storage archive contains bucket configuration, object metadata, original object names, contents and SHA-256 digests. Source object names are stored inside the encrypted archive. Daily exports include managed Auth tables and can contain password hashes and MFA data, so the archive and decryption key require restricted access.

The database transaction and Storage downloads do not share a single snapshot. A file modified during export can fail a run. High-write installations need a coordinated recovery-point strategy. The worker currently buffers each Storage object in memory. Review file limits before expanding beyond current GoBase image uploads.

A successful upload is not a restore rehearsal. Before declaring the recurring backup ready, decrypt the first pair on an isolated target, restore database and files using the provider's supported restore process, compare counts and checksums, and repeat tenant access checks. Managed Auth restoration requires a compatible Supabase target. The existing offline application drill is a separate procedure.
