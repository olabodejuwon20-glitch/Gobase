# GoBase v1 launch checklist

**Status — preparing for public signup. Launch approval pending.** Keep expansion work on `next/roadmap`. The active V1 release is on `main`. See the [V1 security checks](v1-security.md). See the [backlog](backlog.md) for evidence and the [runbook](pilot-release.md) for recovery and alert procedures.

## Already demonstrated

- [x] Local v1 landing page and onboarding passed fresh signup and workspace creation for business owners, developers and agencies with local Supabase auto-confirm enabled. The selection carries through the current page session. Recheck after any email redirect. Browser checks covered 360px and 1280px widths, policy links and both simulated confirmation settings. No external email was sent.

- [x] Candidate `054d437` passed the access suite, three import tests and the Next.js production build with staging configuration.

- [x] Hosted signup, login, password recovery and Collections REST passed earlier pilot checks. Public inbox delivery is still open below.
- [x] Staging at `4650d1f` preserved existing products and content, detected duplicate imports, published drafts and accepted an on-site order and enquiry. An invited client could see the enquiry and could not read the other site.
- [x] Synthetic restore tests recovered records, permissions and media. Simulated inboxes accepted order emails and a test alert.

## Work we can do before buying a domain

- [x] Engineering · REL-06 local — Verify the [role matrix and API audit references](#additional-local-tenant-isolation-evidence) against the current policies and local production build.
- [ ] Engineering · REL-06 hosted — Confirm staging migration parity, repeat the role matrix on disposable sites, verify private downloads after revocation and check hosted request IDs against server logs. Confirm audit requirements for direct Supabase operations.
- [ ] Operations · REL-01/02 — Schedule monitoring, assign an operator and verify a staged outage reaches them. Verify repeat alerts and recovery. An alternate alert channel can work before email setup.
- [ ] Owner and operations · REL-03/04 — Agree on retention, acceptable data loss and recovery time, support coverage and escalation. Approve handling of production data before restoring an actual backup and Storage objects to an isolated target. Record recovery times and verify tenant isolation.

## Domain and email decisions

- [ ] Owner · REL-05 — Decide whether to keep signup confirmation disabled. Test the chosen policy with a new external account.
- [ ] Engineering · REL-08 — Verify a sending domain in Resend, configure Supabase Auth SMTP and allowed redirects, then test password reset through a real inbox outside the project team. Follow the link, set a new password and sign back in.
- Optional app address — Keep `gobase-silk.vercel.app` or add a custom hostname in Vercel. If changed, check TLS, auth redirects, admin links, existing SDK URLs and order admin links.
- Conditional · STORE-01 — If launching order email, configure the shared verified sender in `ORDER_EMAIL_FROM`. Verify owner and customer delivery on an enabled test store and silence on a disabled store. Website owners control recipients. Branded senders per website and general enquiry emails are outside this tested flow.
- Conditional · SHOP-01 — Require a live development-store test before advertising Shopify support. Record any deferred scope in release notes.

## When the owner requests launch

1. Compare the candidate with current `main`. Record the exact commit, scope, reviewer, open risks and previous working Vercel deployment. Recheck backups and rollback compatibility.
2. Run `npm ci`, `npm test`, `node tests/content-import.mjs` and `npm run build` against staging. Repeat both handoff journeys and hosted auth and API checks. Record the date, revision and result beside each completed item.
3. Review remaining boxes and obtain explicit approval for the tested revision and any deferrals (REL-07). Only then merge to `main` and verify the production deployment.
4. Recheck login, recovery, SDK, publishing, client isolation, enquiries and orders using designated test sites. Confirm monitoring is healthy. Follow the runbook for any regression.

## V1 security review evidence

- Local checks passed for internal table RLS, direct client access denial and role-change logging. The migration needs staging verification with the worker and collections API before rollout. Apply the new migration only to an existing baseline.
- Dashboard and admin responses block framing and omit referrers. The SDK retained cross-origin access and public forms remained embeddable. The worker returned 401 without credentials.
- Browser upload checks now compare declared types with JPEG, PNG and WebP signatures across media, product photos and imports. Storage still enforces size and MIME restrictions. Server-side image decoding is implemented locally. See Image upload rollout below.
- The production dependency audit reported zero known issues at review time. Local monitoring tests passed. A synthetic PostgreSQL 16 restore passed with submission, media and policy checks.
- Pending work includes MFA recovery, email ownership verification for public signup, hosted audit verification, scheduled alerts, retention decisions, production recovery rehearsal and independent review. Keep release approval pending.

## Authenticator rollout

Local Supabase passed enrollment, invalid and valid codes on both routes, email recovery with a second factor, removal, and password-only login after removal. The database suite, synthetic restore and Next.js build passed.

- Enable TOTP enrollment and verification in Supabase Auth for the intended environment before offering setup. Apply the private controls and MFA migrations in order. Rehearse on staging with synthetic accounts first.
- An owner can select Account → Two-factor authentication. A client can use the same control on the website admin page. Scan the QR code in an authenticator and verify a six-digit code. A verified authenticator is required on subsequent password sign-ins. Keep a secure backup of the authenticator before switching devices.
- Test both sign-in routes, an incorrect code, recovery by email and authenticator removal. Confirm existing accounts without factors retain access and a password-only session for an enrolled user has no private rows. Public SDK feeds and standalone API keys have separate access rules.
- Lost-device recovery needs a documented identity verification and escalation process before public rollout. Password reset alone cannot replace a lost authenticator. Keep the MFA-capable sign-in UI available for enrolled users during rollback.

### Monitoring handoff

- [x] Local API request references and outcome logs tested with synthetic inputs. Both public homepage probes returned HTTP 200 in availability-only mode.
- [ ] After release approval, verify the hardened headers on production, enable the scheduled workflow and confirm operator notification and recovery. Track repeat-alert suppression and aggregate server-error thresholds under REL-02. See the [runbook](pilot-release.md#v1-api-audit-and-scheduled-checks).

## Image upload rollout

- Local checks passed for private media and catalog uploads, direct-write restrictions, role revocation, MFA, metadata removal and synthetic database restore. Run `node --test tests/images.mjs` and `npm test` after changes.
- Configure a separate image signing key and matching image writer in each deployment environment. See [the image runbook](v1-security.md#image-processing). Coordinate the validated images migration with the updated app during a short upload pause. Older clients must refresh because direct writes to the final buckets are blocked. Roll back to a compatible uploader if needed.
- Verify manual and imported images on staging. New still images are limited to 5 MiB before and after processing and 32 megapixels. Existing images are untouched. Catalog images remain public by URL. Private media requires authorized access.
- The private inbox holds originals until processing. The server removes the source after downloading it and the client retries cleanup. Interrupted transfers can leave private objects. Agree on a retention interval and schedule cleanup via the Storage API before public rollout.

## Account privacy and retention

Apply the account privacy migration after the MFA migration. On staging, open Account → Data and privacy and repeat the export, deletion request and cancellation checks with a test owner and a client. Account JSON covers the signed-in identity, owned workspace names and IDs, accepted roles and the deletion request timestamp. Handle broader personal data requests separately.

Before public signup, assign an operator and a review interval for the restricted Supabase account_deletion_requests table. Confirm identity through an approved channel, offer export and resolve owned workspaces and Storage ownership. Check pending invitations, retained records, audit history and backups. Recheck cancellation immediately before fulfilling an approved request through Supabase Auth. Deleting the identity removes accepted memberships and its queue entry. Owned workspaces block deletion. Confirm completion and record any legally required retention separately.

Website owners can preview a batch of up to 500 enquiries by website, environment and age, then explicitly remove it. Check the business retention policy and any holds first. Cleanup is manual. Orders, activity logs, backups and temporary files need separate retention decisions. Review residual personal data in those systems before reporting erasure.

## Public policies and support

- Review the drafts at /privacy, /terms and /cookies before publication. Confirm operator identity and address, jurisdiction, applicable legal bases and rights, data transfers, retention periods, complaint channels, contract terms and effective dates. Review actual production cookies and third-party settings. Remove draft labels and reconsider indexing after approval.
- Set GOBASE_SUPPORT_EMAIL to a monitored public inbox, rebuild and test the contact link at /support. Verify inbound delivery and assign owners for security, account recovery and privacy requests. The pilot fallback directs clients to their inviter.

## Additional local tenant isolation evidence

On 2026-12-25, local changes based on `518435f` passed `npm test`. The final PGlite checks use synthetic sessions and real invitation redemption. They compare an assigned site, another site in the same workspace and a site owned by a different account. Roles apply across Development, Staging and Production. An entry API key reads published entries only within its site and environment.

| Role on the site | Read entries and private media | Edit entries and process private images | Manage forms, read submissions and process catalog images | Read API key rows |
| --- | --- | --- | --- | --- |
| Owner | Yes | Yes | Yes | Yes |
| Client admin | Yes | Yes | Yes | No |
| Content editor | Yes | Yes | No | No |
| Viewer | Yes | No | No | No |
| Revoked member or expired member session | No | No | No | No |

The workspace activity log attributes acceptance to the invitee and revocation to the owner. Members cannot read the owner log. The local production build returned distinct server-generated request IDs on successful, denied and rejected calls, including form and order preflights. Unit tests also cover throttling and exceptions. Hosted Storage delivery, legacy signed URL expiry, deployed API logs and migration parity still need verification.

## Hosted verification before staging push

Read-only REST checks using existing QA accounts passed against production. The client had one assigned site and could not read items, products, orders, invitations or email settings for five unassigned sites. Private storage listings for those sites were empty or denied. Anonymous private-table reads were denied. The gobase bucket is private and catalog images are public by design.

The live password recovery form requests a redirect to https://gobase-silk.vercel.app. The request was intercepted before sending email. An unknown admin URL showed the website sign-in screen without exposing website data. Actual email-link completion and Supabase redirect allowlist validation remain pending. This check does not replace tests for every hosted role, writes, revocation or signed URL expiry.

Historical check before the V1 console release. Vercel reported main as the production branch and production commit cd2412ffb0035354935a7f9a7f1b9110f1f53c34. The deployment at that time ran older database policies. Check the current migration list before each release. Automatic Vercel deployment is disabled for staging/self-service-connection in vercel.json so this branch can be stored on GitHub without launching it.
