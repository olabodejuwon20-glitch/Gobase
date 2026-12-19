# GoBase pilot readiness

## Public enquiries and media

- A published form accepts submissions without a login. A form URL or ID can be embedded on a separate frontend such as Fieldwork. CORS is open for this public endpoint and browser clients omit credentials. An Origin header is not an authorization signal.
- Each published form accepts up to 15 valid submissions in the preceding minute. Invalid field names, missing required answers, invalid values and oversized payloads are rejected. The REST endpoint returns 429 and Retry-After when the limit is reached. Submissions are available only to the workspace owner and the assigned client admin. Unpublish the form to close its public endpoint. Hiding a dashboard module does not unpublish a form.
- Private media uses the private `gobase` bucket. Site permissions govern upload, listing, signing, and deletion. Supported image uploads are PNG, JPEG and WebP, each capped at 5 MiB. The dashboard issues signed preview URLs for 120 seconds. Treat a signed URL as temporary access for anyone holding it. Previously cached responses may remain visible until their cache expires. Store catalog photos use a separate public bucket.

## Restore and rollback

Run `bash scripts/verify-local-restore.sh` on a Docker host. It starts two isolated PostgreSQL 16 containers, seeds synthetic data, copies a database backup and a separate media archive, and verifies record counts, policy count, anonymous access, form function, and restored media bytes. This drill represents database and media recovery. It uses lightweight local Auth and Storage schemas.

For hosted recovery, first confirm the Supabase plan, backup retention and the most recent restore point. Restore into a separate, access-restricted Supabase project. Restore Storage objects separately and compare hashes for sampled files. Check each environment, account and role isolation, media permissions, collection writes and an enquiry using a disposable account before pointing any frontend at the restored project. Record the data recovery point, elapsed time, and owner approval. Keep the current production database untouched while validating the restore.

For a frontend regression, roll back to the previous known-good Vercel deployment and check both GoBase and Fieldwork. Verify database compatibility before any rollback. Keep additive migrations in place if the older app can run with them. If a database rollback is required, stop writes, preserve a current backup, and use the verified restore procedure after sign-off. Rollback can discard data written after the restore point.

## Alerting and pilot support

- Assign a pilot operator and a route for escalation before inviting users. Track the site, approximate time, affected flow and deployment ID in each report. Exclude credentials, reset links, signed previews and enquiry bodies from support logs.
- Monitor GoBase and Fieldwork availability, Vercel server errors, Supabase database and Storage health, and failed delivery jobs when email is enabled. Page the operator if availability fails twice in succession or if server errors exceed 5% for 10 minutes. Treat spikes in form throttling as a review signal. Verify alert delivery with a deliberately failing check on a test target before making a rollout decision.
- Start with invited pilot sites. Confirm support contact and hours, data retention and deletion terms, backup retention, and recovery objectives before onboarding them. Apply retention decisions to enquiries, media, diagnostics and backup copies.
- Keep account email confirmation as currently configured during this closeout. Revisit the policy for public release. Shopify live verification and new connectors remain outside this sprint.

Public release remains gated on a hosted restore drill, verified alert delivery, retention decisions and product owner sign-off.
