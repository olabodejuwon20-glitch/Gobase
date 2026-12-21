# GoBase

GoBase is a workspace for managing the content and operations behind multiple websites. A business owner can publish pages, review enquiries, or run a product catalog. A developer can connect an existing frontend through the browser SDK or REST API. An agency can manage several client sites and give each client a separate admin link with access to their own site.

Keep your website on its current host and connect the modules you need. Visitors can read content, submit enquiries, and request orders on your website.

[Open GoBase](https://gobase-silk.vercel.app/) · [Try the Fieldwork service-business demo](https://fieldwork-garden-demo.vercel.app/)

## What you can use

| Module | What it does |
| --- | --- |
| Content and media | Draft and publish entries, manage private images, and read published content from your frontend. |
| Forms | Publish forms, embed them on your website, and review submissions in GoBase. |
| Collections | Define fields and manage structured records from the dashboard or through scoped REST keys. |
| Store | Import products in bulk, manage inventory, and handle order requests. Per-store notification settings are available. |
| Team access | Invite someone to a specific website and share its private admin link. |
| Connectors | Edit WordPress posts and pages through the pilot. The Shopify pilot supports product titles, stock by location, and order notes, with testing so far against a simulated Shopify API. |

## Get started in the dashboard

1. Sign in, create a workspace, and choose the setup that fits you. GoBase offers business owner, developer, and agency options.
2. Select **Add website**, enter the site's domain, and choose the modules it needs. For a custom frontend, select **GoBase** as its platform. Use the website's **Setup** tab to update its modules later.
3. Open **Integrations** for the website. Copy the SDK or embed snippet, use the generated prompt with your website builder, or use the documented API. **Test connection** can check the public endpoints or the installed SDK.
4. In **Production**, publish the content, form, or products you want visitors to see. Open your website and verify the changes.
5. To hand over management, create an invitation in **Team** or **Integrations → Client access**. Share the website admin link and the one-time code privately. The invitee signs in with the invited email and redeems the code within 24 hours.

Use **Client admin** for a manager who needs to handle the site's content and operations, **Content editor** for content and media edits, and **Viewer** for read access. The workspace owner controls invitations, API keys, and connector setup.

### Example workflows

- **Business website.** Create a draft in **Content**, publish it, then load it from your frontend. Publish a form in **Forms** and use the on-site form snippet from **Integrations → SDK & API**. Responses appear under **Forms → Submissions**.
- **Online store.** Go to **Store → Import & export** to preview and import a CSV, JSON, or JavaScript data file. Manage products and quantities from **Products** and **Inventory**. Review requests under **Orders**. Confirming a request deducts stock. Payments are collected separately, and **Mark paid** records the payment in GoBase.
- **Agency handoff.** Register each client site in your workspace and share a separate admin link and invitation for each one. GoBase applies permissions per website.
- **Order emails.** In **Store → Order emails**, choose a recipient for store notifications and whether customers receive a confirmation. Live sending requires a verified Resend sender and server-side worker configuration.

## Move an existing website

Open **Integrations → Quick start** and choose what access you have. GoBase shows the relevant SDK, builder embed, or available connector path. With only the public URL, prepare the workspace and share the instructions with someone who can authorize or edit the site.

- Use **Migrate products** to open the guided catalog importer with draft-only saving. Export the original data from your previous system or ask its owner for a copy. Review missing images and duplicate rows before continuing.
- Use **Migrate content** to import a CSV or a JSON array with `title`, `slug`, and `body` fields. Each batch can contain up to 500 entries and be up to 1 MB. GoBase skips existing slugs in the selected website and environment, and saves valid entries as drafts. Use the sample CSV in the importer. Move images and original layouts separately.
- Recreate form fields in GoBase. Keep past submissions in their original system. For collections, define fields before adding records through the dashboard or REST API.
- Use **Test connection** and the website checklist on a test site. The public feeds read published records in the site's Production environment. Use a separate staging project or test site for public endpoint and order checks. After checking your preview, make the final switch in your host or builder and share the private admin link with the owner.

## Connect a frontend

The browser SDK uses a public website ID. In this example, replace the IDs with the values from the site's Integration Center and add a container with `id="enquiry"` on the page.

```js
import { createClient } from "https://gobase-silk.vercel.app/gobase.js";

const site = createClient("YOUR_WEBSITE_UUID");

const entries = await site.content();
await site.mountForm(document.querySelector("#enquiry"), "YOUR_FORM_UUID");
```

Enable public content in **Integrations** to use `site.content()`. Published forms can accept enquiries from a separate domain. For a store, load products with `site.products()` and call `site.openOrder(product.id, selectedSku)` from the Order button to open the form on the current page. The Fieldwork example includes the frontend source and uses public identifiers. [See the example](examples/fieldwork-garden-demo/)

### Collections REST API

Enable **Collections** and **API keys**, create your collection, then use **Copy records API URL** on the collection card. In the same environment, create a **Read published collection records** or **Read and write collection records** key. Send the key from your server in the `Authorization: Bearer <key>` header. Write keys can also read drafts. Both key types are scoped to the website and environment and can be revoked in **API keys**.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/collections/{collection}/records?limit=20&cursor={cursor}` | Lists records and returns `nextCursor`. Omit the cursor on the first page. Limit is 1–100. |
| GET | `/api/collections/{collection}/records/{record}` | Reads one record. |
| POST | `/api/collections/{collection}/records` | Creates and returns a record. |
| PATCH | `/api/collections/{collection}/records/{record}` | Updates supplied properties and merges supplied fields into the record's data. |
| DELETE | `/api/collections/{collection}/records/{record}` | Deletes the record and returns HTTP 204. |

This request creates a draft in a collection with a `Duration` field.

```bash
curl --request POST "$GOBASE_URL/api/collections/$COLLECTION_ID/records" \
  --header "Authorization: Bearer $GOBASE_KEY" \
  --header "Content-Type: application/json" \
  --data '{"title":"Studio consultation","data":{"Duration":"30"},"published":false}'
```

Field names must match the collection schema, and field values are strings, including numbers and ISO dates. New records default to drafts. The Collections API allows 60 successful operations per key per minute. `GET /api/data` remains available for published entries and records and returns up to 100 items. Use its optional `id` query parameter to filter by item or collection. Keep private keys out of frontend code.

### Connect a hosted platform

- **WordPress.** Register the site's HTTPS hostname and open **WordPress** in **Production**. Create an application password under **Users → Profile** in WordPress, use it in **Test connection**, and load posts or pages to edit. The WordPress host must permit cross-origin REST requests from GoBase, including the Authorization header and GET, POST, and DELETE. **Disconnect** clears the session and attempts to revoke that application password.
- **Shopify.** Register the permanent `myshopify.com` domain and open **Shopify** in **Production**. Connect with an installed app's client credentials or Admin API token. Grant the product, inventory, and order scopes required for the actions you intend to use. This pilot supports title edits, stock updates, and order notes. Live verification with a Shopify development store is pending.

## Run locally

GoBase uses **Node.js 24**, **Next.js**, **TypeScript**, and **Supabase**. The hosted app runs on **Vercel**.

```bash
git clone https://github.com/olabodejuwon20-glitch/Gobase.git
cd Gobase
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). With no Supabase environment variables, GoBase opens in demo mode and saves changes to that browser.

### Use a real database

1. Create a Supabase project for development and apply the SQL files in [`supabase/migrations`](supabase/migrations/) in filename order on a fresh database.
2. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to your project's URL and publishable key.
3. Enable email/password authentication and configure Supabase Auth's site URL and allowed redirect URLs for the hosts you use. Restart the app and test with separate owner and invitee accounts.
4. For Vercel, use the repository root and the Next.js preset. Set both Supabase variables before building. Use separate Supabase projects for pre-production and production deployments.

```bash
npm test
npm run build
```

The tests cover database policies and feature behavior, including collections, team access, and form limits. See the [pilot readiness runbook](docs/pilot-release.md) for private media policy, deployment checks, and the backup and restore procedure. See the [GoBase backlog](docs/backlog.md) for blocked work, release checks, and deferred builds.

### Founder console

Use the regular GoBase sign-in, then open /console in the same browser.
Client dashboards remain at /admin/[id]. The console shell is public. Its
database function checks a private founder membership, confirmed identity,
current first-party session and verified MFA factor on every call. Enrol an
authenticator on the first visit. Never share setup secrets or codes.

Database administrators manage gobase_private.founders by verified Auth
UUID only. Remove the row and revoke sessions immediately to withdraw
access. Already displayed data can remain visible until the next refresh
or five-minute display timeout. No client role grants founder access.
Apply the founder_console migration before use. Directories display a
maximum of 100 records each. Counts are platform-wide.

For optional read-only AI reports, configure GOBASE_ADMIN_OPENROUTER_KEY on
the server with a dedicated project and budget limits. A question sends
its text and aggregate counters to OpenRouter and its selected free provider. The console requests providers that deny data collection, with no paid fallback. No directory rows are supplied.
Leave unset to disable model analysis. The model cannot invoke tasks.

Apply the console_tasks migration for founder task approvals. In /console#ai
use /report or /diagnostics to save aggregate results, or /retry to select
one deferred email. Task commands run locally in GoBase. Approvals are
single-use, session-bound and expire in two minutes. Retry requires a new
authenticator code. It advances eligibility for the next worker run and
does not guarantee delivery. The task log shows the latest 30 entries.

### Operating the founder console

Use **Users** to review an account, suspend or reactivate it, or grant ticket
support access. Staff use /support after MFA. They cannot use the founder console.
Use **Workspaces → Manage members** to change or revoke an accepted site role.
Account suspension blocks new sign-ins, removes sessions and denies protected
database reads. A previously issued access token can remain valid on endpoints
until it expires. Revoking a session prevents refresh.

**Support** shows signed-in users’ private tickets. Support staff can reply,
prioritise and resolve tickets. Replies remain in the thread. Never put secrets
in tickets. Read the operation history under **Audit log → Administrator actions**.

**Feature controls** controls new WordPress registrations, new support tickets,
OpenRouter analysis and the daily report. Maintenance pauses the dashboard
sign-in and registration forms for 15 minutes. It does not block the authentication
API or affect existing sessions. The founder console remains accessible.

**Recovery** lists seven days of configuration copies from this same database
(workspace IDs and names, site IDs, workspace references, names, domains and
platforms). Daily at 08:15 UTC, pg_cron saves a copy. Rehearsal loads temporary
tables and checks record counts, references and uniqueness. Keep separate external
database and file backups for disaster recovery. Run
`bash scripts/verify-local-restore.sh` for the isolated Docker fixture drill.

**Admin AI → Schedules** enables a deterministic aggregate morning report at
08:00 WAT. Briefings remain in the founder console for 30 days. No model or
email provider is involved. Both scheduled jobs require pg_cron.

Run `npm test` for database isolation and operation tests. For browser checks,
start a configured local build on port 3181, then run `python3 tests/console_ui.py`
with Chromium and Playwright installed. This test intercepts Supabase calls
and uses fictional data. It does not establish a real founder session.
