# GoBase pilot readiness

## Public enquiries and media

- A published form accepts submissions without a login. A form URL or ID can be embedded on a separate frontend such as Fieldwork. CORS is open for this public endpoint and browser clients omit credentials. An Origin header is not an authorization signal.
- Each published form accepts up to 15 valid submissions in the preceding minute. Invalid field names, missing required answers, invalid values and oversized payloads are rejected. The REST endpoint returns 429 and Retry-After when the limit is reached. Submissions are available only to the workspace owner and the assigned client admin. Unpublish the form to close its public endpoint. Hiding a dashboard module does not unpublish a form.
- Private media uses the private `gobase` bucket. Site permissions govern uploads, listing, downloads and deletion. Supported image uploads are PNG, JPEG and WebP, each capped at 5 MiB. The dashboard downloads previews using the current session and releases the local blob URL on close or navigation. Verify that fresh downloads fail after revocation. Previously downloaded copies and any unexpired legacy signed URLs need separate consideration. Store catalog photos use a separate public bucket.

## Restore and rollback

Run `bash scripts/verify-local-restore.sh` on a Docker host. It starts two isolated PostgreSQL 16 containers, seeds synthetic data, copies a database backup and a separate media archive, and verifies record counts, policy count, anonymous access, form function, and restored media bytes. This drill represents database and media recovery. It uses lightweight local Auth and Storage schemas.

For hosted recovery, first confirm the Supabase plan, backup retention and the most recent restore point. Restore into a separate, access-restricted Supabase project. Restore Storage objects separately and compare hashes for sampled files. Check each environment, account and role isolation, media permissions, collection writes and an enquiry using a disposable account before pointing any frontend at the restored project. Record the data recovery point, elapsed time, and owner approval. Keep the current production database untouched while validating the restore.

For a frontend regression, roll back to the previous known-good Vercel deployment and check both GoBase and Fieldwork. Verify database compatibility before any rollback. Keep additive migrations in place if the older app can run with them. If a database rollback is required, stop writes, preserve a current backup, and use the verified restore procedure after sign-off. Rollback can discard data written after the restore point.

## Alerting and pilot support

- Assign a pilot operator and a route for escalation before inviting users. Track the site, approximate time, affected flow and deployment ID in each report. Exclude credentials, reset links, signed previews and enquiry bodies from support logs.
- Monitor GoBase and Fieldwork availability, Vercel server errors, Supabase database and Storage health, and failed delivery jobs when email is enabled. Page the operator if availability fails twice in succession or if server errors exceed 5% for 10 minutes. Treat spikes in form throttling as a review signal. Verify alert delivery with a deliberately failing check on a test target before making a rollout decision.
- Start with invited pilot sites. Confirm support contact and hours, data retention and deletion terms, backup retention, and recovery objectives before onboarding them. Apply retention decisions to enquiries, media, diagnostics and backup copies.
- Keep account email confirmation as currently configured during this closeout. Revisit the policy for public release. Shopify live verification and new connectors remain outside this sprint.

### Availability alert drill

Run `node --test tests/availability.mjs` to check the healthy, transient failure and consecutive failure cases. The one-shot probe checks an HTTPS endpoint, retries once after 30 seconds, and sends one alert if both checks fail. Run it from a monitoring host or manually with the following settings.

```bash
GOBASE_PROBE_URL=https://gobase-silk.vercel.app/ node scripts/check-availability.mjs --dry-run
```

Set `GOBASE_ALERT_FROM`, `GOBASE_ALERT_TO`, and `RESEND_API_KEY` in the environment to enable delivery. An optional `GOBASE_PROBE_API_KEY` supplies the apikey header to the target only. Set `GOBASE_ALERT_TEST=1` for a labelled test alert, and use an intentionally failing path on an isolated staging service. Exit 0 means healthy or recovered, 1 means two probes failed, and 2 means the check could not run or delivery failed. The script is manual and does not set up a schedule. Production monitoring should confirm the operator route and handle deduplication across scheduled runs.

The hosted synthetic restore passed on Gobase Test, including record comparison, access checks and a private media checksum. The alert drill accepted two controlled staging failures and sent one message to Resend's simulated inbox. Resend rejected the real inbox test. Public release still requires a verified operator alert route, approved retention and support procedures, and product owner sign-off. A restore of an actual production backup has not been exercised.

Track open release checks and deferred builds in the [GoBase backlog](backlog.md).

### V1 API audit and scheduled checks

Search server logs for the X-Request-ID returned by a GoBase API response. Events named gobase.api contain a generated reference, UTC time, route label, method, status, outcome and duration. Review denied and throttled responses alongside failed requests. This covers Next.js API handlers. Direct Supabase authentication and database operations have their own logs. Limit access to operators and agree retention before launch.

The GitHub Actions availability workflow checks the homepage, console, support and Fieldwork every 15 minutes, subject to GitHub scheduling delays. The three GoBase routes must pass the frame, referrer and MIME checks. Two failures 30 seconds apart fail the job. Set GOBASE_MONITOR_ENABLED to false to pause checks. GitHub notification preferences determine who receives failed-run notices.

Email is opt-in. Configure the repository secrets GOBASE_ALERT_FROM, GOBASE_ALERT_TO and RESEND_API_KEY and set the variable GOBASE_SEND_ALERTS to true after validating the operator address. Without that configuration the probe runs in dry-run mode and still fails the job on persistent errors. Confirm receipt and recovery during a controlled drill. Multiple failing targets or successive runs can produce multiple notices.

## Domain-free incident drill and temporary file cleanup

Use Run workflow on GoBase availability and select drill. Two expected 404s trigger a real failed-run notification from GitHub. Check the on-call inbox against the exact revision. Run again without drill to check recovery. Keep GitHub Actions email notifications enabled. This channel operates independently of Resend.

The image-cleanup workflow runs hourly at minute 23 UTC and can also run manually. The worker verifies GitHub Actions OIDC issuer, audience, repository ID, workflow and main branch. Its service-only query selects up to 100 objects in image-inbox older than 24 hours since creation or update. It deletes only matching temporary paths via Storage. Investigate repeated full batches or failures. Disable the workflow to pause deletion. Deploy with gateway JWT verification disabled only because the function verifies GitHub identity itself.

See the [offline recovery procedure](../scripts/recovery/README.md).
