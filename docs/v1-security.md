# GoBase V1 security checks

V1 ships from main. Release checks use synthetic data. The Actions workflow runs on pull requests into main and on main pushes. A push can trigger Vercel before CI finishes, so run the checks locally first. Require the verify job in repository rules before relying on it as a merge gate.

## Database permissions

Keep gobase_private outside the schemas exposed by PostgREST. Public RPCs run as the caller. The private implementations perform authorization even if called directly. Only database administrators manage founder membership. Check the following matrix after migrating. The anonymous maintenance check returns one boolean.

| Public RPC | Required access | Result |
| --- | --- | --- |
| dashboard_maintenance | Anonymous or signed in | Maintenance state |
| founder_snapshot | Founder with confirmed account and active session | MFA challenge or verified founder dashboard |
| console_operations | Verified founder with MFA and fresh TOTP for sensitive commands | Operational data or a validated change |
| console_task | Verified founder with MFA | Preview, cancellation, approval or history scoped to the founder |
| support_inbox | Live session, confirmed account and enrolled MFA when applicable. Staff must use MFA | Own tickets, or staff queue for designated staff |
| console_report_context | Verified founder, MFA, analysis enabled | Seven aggregate fields, no directories |
| operation_budget | Live session, enrolled MFA when applicable | Capacity for images or Shopify, never a grant of site access |

Per-account limits reset each UTC minute across server instances. Reports allow 10, support changes 20, Shopify requests 60 and image processing 120. These counts are independent of provider limits. A 429 response from a limited route includes a retry interval. Do not include private records or secrets in questions sent to an AI provider.

## Image processing

Use a separate Ed25519 key pair for each environment. Generate it in a trusted secret manager or using Node crypto.generateKeyPairSync. Store the base64 PKCS8 DER private key only as the sensitive GOBASE_IMAGE_SIGNING_KEY server variable. Put the matching base64 SPKI DER public key in key.js for that environment. The repository includes the production verification key only. Deploy the image-writer function with index.js, handler.mjs and key.js. The function verifies the signed request itself, then uses the caller's bearer token against the can_process_image RPC before writing. No Supabase service credential belongs in Vercel.

Coordinate validated_images and security_controls with the app rollout. Keep direct final-bucket writes restricted. The server normalizes still images and signs a 60-second authorization for one user token, object name, content type and digest. Only the final insert uses Supabase's internal service role. No overwrite is allowed. Private previews use an authenticated download with a fresh cache nonce, then release the local blob URL on close or navigation. Downloaded copies cannot be recalled. An older app that lacks the matching signer will fail uploads. For rotation, pause uploads, update the function and sensitive variable together, redeploy and run the smoke test before resuming.

For the staging drill, build against the synthetic restore project and start the app on 127.0.0.1 port 3198 with the staging signing key. Set GOBASE_RESTORE_FIXTURES to the protected staging fixture directory containing accounts.json and source.json, then run `node --env-file=.env.local scripts/verify-image-staging.mjs`. The test refuses other Supabase projects. It checks the owner and unrelated account, MFA-gated founder endpoints, image normalization, visibility, invalid data, cleanup and sign-out. It removes only its temporary files and signs out only its own sessions.

## Outstanding launch checks

- Confirm interrupted inbox cleanup and retention. After a browser closes before processing, temporary originals can remain private. Use Storage APIs for object deletion.
- Verify a real database backup and independent object backup on an approved isolated target. The daily in-database configuration copy covers only workspace and website configuration.
- Complete sender verification, mailbox ownership checks, re-verification for automatically confirmed accounts and provider password screening. A successful password reset must leave enrolled MFA protections intact.
- Check operator alert receipt and recovery, production role coverage and signed URL expiry. See [pilot operations](pilot-release.md).
