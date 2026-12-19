# GoBase web

This repository contains the active Next.js and TypeScript app. Use Node 24 and npm ci, then npm run dev. No environment variables are required for a local demonstration. Demo data is saved to this browser only. Use fictional addresses and reset from Account.

## Supabase staging

1. Create an isolated Supabase project, enable email/password sign-in and require email confirmation. Apply the SQL files in supabase/migrations in filename order once in a fresh database.
2. Copy .env.example to .env.local. Set the project URL and publishable key. Never include a service-role key. Both public variables are needed at build time.
3. Configure the Supabase Auth site URL and allowed redirect URLs for the intended host. Restart Next.js. Create two verified test accounts in separate browser sessions.
4. Create a workspace and two websites as the owner. Create a viewer invitation for one website and privately share its code. The invited user selects Workspaces → Join website and enters the code within 24 hours. Verify that only the invited website appears. Revoke access in Team. Reload the viewer page to refresh the list. Policies are checked on database requests.
5. For Vercel, use the repository root. Use the Next.js preset, configure both public variables for the target environment and rebuild. Hosted builds require both variables and an sb_publishable_ key. Local builds without either variable use demo data. Use separate projects for staging and production.

## Verification

Run npm test for local PostgreSQL policy and trigger tests with a simulated Supabase auth schema. Run npm run build and npm start. With Playwright Python and /usr/bin/chromium installed, run python tests/ui.py against localhost port 3000 in demo mode.

## Website modules

Use a Supabase-backed session for website modules. Select Websites, a site, then an environment. Records, content, forms, submissions, media and keys belong to that environment. Site viewers can read unpublished content and private media across environments. Only owners can change data or inspect keys and submissions. Publishing makes a form available at /forms/{id}. Public submissions are validated and limited to 15 per minute per form.

Create a key with the desired read scope and store it privately on your server. Request GET /api/data with an Authorization header containing Bearer followed by a space and the key. The response contains up to 100 published entries or records from the chosen environment. An optional id parameter filters by item or parent collection. Keys can be revoked from the website.

### WordPress pilot

An owner adds a WordPress website by its HTTPS hostname and opens **WordPress** in the Production environment. In WordPress, create a dedicated application password under **Users → Profile** for a user with the right post and page permissions. The host must allow cross-origin REST requests from GoBase, including the Authorization header and GET, POST and DELETE methods.

**Test connection** verifies the account and displays its editing capabilities. Load posts or pages, review a record, and save its title and content. The connector checks for upstream changes immediately before each save. WordPress applies its own per-record permissions. Check connection refreshes account capabilities. The console shows the last connection check and successful content operation.

Application passwords stay in the current browser session and clear when leaving the connector or switching websites. **Disconnect** attempts to revoke the specific application password in WordPress. When revocation cannot be verified, GoBase clears its session and prompts the owner to revoke the password in WordPress.

Custom frontends can continue to use the GoBase SDK and APIs for content, forms, catalogs and order requests. Native edits on another hosted platform require a connector for that platform and its permissions.

## Limits

Registration does not verify or host a domain. Invitations use manually shared codes. Environments share a Supabase project and site-level membership. The dashboard shows recent activity and last recorded connection results, without background polling. Monitor public form traffic and configure additional abuse controls before broad rollout.

## Website setup and store

Apply 005_store.sql after the foundation and modules migrations. New sites use the three-step Add website flow. For an existing website, use Setup to change its purpose and module selection. Module selection controls dashboard visibility. It does not revoke existing keys, form URLs or team access. Removing Store disables the public catalog and new requests while retaining products and orders.

Workspace owners and invited site managers with store access can manage the store. Choose Store → Products to upload public photos and add options. Each product has its own SKUs, currency, base price and optional sale price. Photos in the catalog bucket can be accessed by URL even before publication. Do not upload confidential images. Only published Production products appear in GET /api/catalog/{siteId}. No key is needed. The response includes name and products. Each product includes id, title, description, category, currency, price, sale, images, variants (sku, size, color, available) and orderUrl. Use `sale ?? price` for the display amount. For on-site orders use the browser SDK and call `site.openOrder(product.id, selectedSku)` after loading products. For a hosted storefront use /shop/{siteId}. Copy an embed snippet from Store → Connect.

Order requests are for a single SKU and quantity. Confirmation checks and deducts stock within the database transaction. Cancelling a confirmed order restores it. Contact the buyer directly, collect payment externally, and use Mark paid for bookkeeping. Store → Order emails can send new-order alerts and customer confirmations once the deployment has a verified Resend sender. Payment processing, tax and shipping rates are handled separately. Before opening to public traffic, review privacy, spam protection and order retention. Do not use email alone as proof of customer identity.

### Shopify pilot

Register a Shopify website using its permanent `myshopify.com` hostname. In Production, open **Shopify** from the website dashboard as the workspace owner. Install a Shopify app owned by the same organization as the store, and use that app’s client ID and secret. An existing installed app’s Admin API access token also works. Shopify credentials are held in the current connector session. To revoke them, manage the app in Shopify.

Grant `read_products` and `write_products` for listing products and updating titles, `read_inventory` and `write_inventory` for per-location stock, and `read_orders` and `write_orders` for listing orders and editing notes. Shopify controls the available order history and may require additional access for older orders. This pilot does not capture payments, create fulfillments, or change order status.

### Collections REST API

Enable **Collections** and **API keys** for the website. In the intended GoBase environment, create a collection and define its fields. Use **Copy records API URL** on its card. Create a key with either **Read published collection records** or **Read and write collection records**. Use `Authorization: Bearer <key>` from your server and keep it out of browser code. Keys are scoped to the selected website and environment. Write keys can also read drafts.

| Method | Path | Result |
|---|---|---|
| GET | `/api/collections/{collection}/records?limit=20&cursor={cursor}` | Returns `records` and `nextCursor`. Omit the cursor on the first page. Limit is 1–100. |
| GET | `/api/collections/{collection}/records/{record}` | Reads one record. |
| POST | `/api/collections/{collection}/records` | Creates and returns a record. |
| PATCH | `/api/collections/{collection}/records/{record}` | Updates only supplied properties and merges supplied fields into the record's data. |
| DELETE | `/api/collections/{collection}/records/{record}` | Deletes it and returns 204. |

For POST send `{"title":"Studio consultation","data":{"Duration":"30"},"published":false}` with `Content-Type: application/json`. Field names must match your collection and field values are strings, including numbers and ISO dates. New records default to drafts. Requests require a valid key and are limited to 60 successful operations per key per minute. Errors include a JSON `error` message and an HTTP status. Revoke keys under **API keys**. The existing `GET /api/data` feed remains available for published content.

## Pilot operations

See [pilot readiness and recovery](docs/pilot-release.md) for form and media policy, the isolated restore drill, and public release gates.
