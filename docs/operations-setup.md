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

Use a private AWS S3 bucket dedicated to GoBase recovery. The workflow uses GitHub Actions OIDC to assume a role limited to listing and reading/writing the backup prefix. No permanent AWS access key or delete permission is needed. Select the region and retention with the owner. Consider a 30-day starting retention and configure it at the bucket after approval.

Create the GitHub environment production-backups, restrict it to main and set these environment secrets.

| Secret | Access |
| --- | --- |
| BACKUP_DATABASE_URL | Supabase direct or session-pooler PostgreSQL connection with read access to public, gobase_private, auth, storage and supabase_migrations. No schema changes or writes are performed. Avoid transaction pooling. |
| BACKUP_SUPABASE_SERVICE_KEY | Separate Supabase server key capable of enumerating buckets and downloading private objects. Never expose it to browsers or logs. |

Set environment variables BACKUP_ROLE_ARN, BACKUP_BUCKET, BACKUP_REGION, BACKUP_S3_ENDPOINT (leave empty for AWS) and BACKUP_PUBLIC_KEY (armored OpenPGP public recipient). The connection URL must contain no query parameters. The worker requires verified TLS using the standard certificate trust store. PostgreSQL 17 pg_dump requires a server version of 17 or earlier.

Keep the corresponding decryption key in a separate protected recovery vault. GitHub receives only the public encryption recipient. Do not create a new recipient unless its private key is backed up and verified independently.

Set the repository variable GOBASE_BACKUPS_ENABLED to true only after adding the configuration and verifying the first manual run. The scheduled job runs daily at 02:37 UTC. The first manual run can use the same variable. Failures fail the GitHub job and use the established notification settings. No plaintext dump is uploaded as an Actions artifact.

Each run streams pg_dump into OpenPGP encryption, downloads all Supabase Storage buckets with server authorization into a separately encrypted tar archive and writes a checksum receipt. It uploads the two encrypted files to an independent store and downloads them again to verify hashes. The storage archive contains bucket configuration, object metadata, original object names, contents and SHA-256 digests. Source object names are stored inside the encrypted archive. Daily exports include managed Auth tables and can contain password hashes and MFA data, so the archive and decryption key require restricted access.

The database transaction and Storage downloads do not share a single snapshot. A file modified during export can fail a run. High-write installations need a coordinated recovery-point strategy. The worker currently buffers each Storage object in memory. Review file limits before expanding beyond current GoBase image uploads.

A successful upload is not a restore rehearsal. Before declaring the recurring backup ready, decrypt the first pair on an isolated target, restore database and files using the provider's supported restore process, compare counts and checksums, and repeat tenant access checks. Managed Auth restoration requires a compatible Supabase target. The existing offline application drill is a separate procedure.


## AWS setup using the supplied template

Sign into AWS using an IAM or IAM Identity Center account allowed to manage CloudFormation, S3 and IAM roles/providers. No root access keys are needed. Open CloudFormation in eu-central-1, choose Create stack with new resources, and upload infrastructure/gobase-backups.json. Use a stack name such as gobase-backups.

If the account already has a GitHub OIDC provider, supply its ARN in ExistingGitHubProviderArn. Otherwise leave it blank. The template creates the private versioned bucket, blocks public access, requires HTTPS and enables AWS storage encryption in addition to GoBase's OpenPGP encryption. Review the IAM changes before creating the stack. AWS charges apply for storage and requests.

Copy the three stack outputs into the GitHub production-backups environment variables BACKUP_BUCKET, BACKUP_ROLE_ARN and BACKUP_REGION. Restrict that environment to main. A role trusting an environment relies on GitHub's deployment branch rules. Set BACKUP_PUBLIC_KEY to the existing encryption recipient after the private recovery key is protected outside this workspace.

The template retains the bucket and OIDC provider on stack deletion. It grants no backup deletion permission and configures no automatic expiry. Agree retention before adding an S3 lifecycle rule. A separate AWS administrator can still change these settings, so this is not immutable storage. The template has been checked locally. AWS deployment and the first real backup still require account access.
