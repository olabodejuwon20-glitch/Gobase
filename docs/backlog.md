# GoBase backlog

Start with the [v1 launch checklist](v1-launch.md) for the release decision.

This is the handoff for work that is blocked, partially verified, or intentionally deferred. Update a row when its blocker changes. Close a row when its verification step passes or the owner explicitly defers it.

## Before a public release

| ID | Item | Current state and blocker | How to close |
| --- | --- | --- | --- |
| REL-01 | Real alert delivery | The manual check detected two staging failures and Resend accepted a message for its simulated inbox. Resend returned HTTP 403 for the real recipient. The GoBase sender domain is still unverified. | Configure a verified sender or choose an operator alert channel. Trigger a staged failure and confirm the alert reaches the operator. |
| REL-02 | Scheduled monitoring | The V1 workflow schedules availability checks every 15 minutes. Confirm scheduled runs, repeat-alert handling, production error thresholds and escalation. | Assign an operator, confirm the GoBase and Fieldwork schedule, and verify failure, recovery, and repeat-alert behavior. Confirm the error and database health signals in the [runbook](pilot-release.md). |
| REL-03 | Production backup restore | Local and hosted synthetic restores passed. The staging access blocker was resolved, and Gobase Test restored records, permissions, and private media. An actual production backup has yet to be restored. | Approve an access-restricted restore target and the handling of production data. Restore the chosen database backup and Storage objects separately. Verify tenant isolation and record the restore time and recovery point. |
| REL-04 | Retention and support | Retention periods, recovery objectives, pilot support ownership, and escalation hours are pending owner decisions. | Agree on data deletion and backup retention, assign support coverage, and record approval in the release checklist. |
| REL-05 | Signup policy | Hosted signup, login, and password recovery passed. Email confirmation is currently disabled. | Decide whether public signup will require email confirmation. If enabled, verify a complete confirmation flow with a dedicated test inbox before launch. |
| REL-06 | Audit and permissions review | [Local role and audit checks](v1-launch.md#additional-local-tenant-isolation-evidence) passed with live-session policies, all three environments and the production build. The original PRD is absent from this checkout. | Confirm requirements for direct Supabase events, repeat the matrix on staging with disposable accounts and verify hosted Storage, revocation and API log correlation. Record evidence or approved deferrals. |
| REL-07 | Launch sign-off | The limited pilot and public rollout are separate decisions. | Review completed checks, outstanding risks, rollback readiness, and the release scope with the product owner. |
| REL-08 | App domain and public account email | Vercel lists `gobase-silk.vercel.app` as the current app domain. No branded sender has been verified for this release. | Choose the GoBase domain and public app hostname. Verify the sending subdomain in Resend, configure Supabase Auth SMTP, and test password recovery with a test account outside the Supabase project team. If signup confirmation is enabled, verify that flow too. Check recovery links and existing integration URLs after the app domain change. |

## Commerce and connectors

| ID | Item | Current state and blocker | How to close |
| --- | --- | --- | --- |
| STORE-01 | Live order emails | Store-level settings, queuing, and the owner and customer templates are implemented. Resend accepted both messages in a simulated test. Production has a Resend API key but no `ORDER_EMAIL_FROM` setting. | Set `ORDER_EMAIL_FROM` to an address on the verified GoBase sending domain. Enable the desired recipients on a test store, place an isolated test order, and verify both messages arrive in real inboxes. The sender is shared and each store controls its own recipients. |
| SHOP-01 | Shopify live pilot | The connector is deployed and passed against a simulated Shopify API. The authorized organization rejected development-store creation because of its quota and listed no accessible store to reuse. | Use an accessible Shopify development store. Connect the app, edit a product title, change inventory at one location, and confirm a test order appears in GoBase. |
| BEA-01 | Missing Bea Luxe product photo | All 85 original products were migrated and the existing Hoodie was preserved. The original **Brushed Gold Minimalist Bangle** photo returned 404. The product uses a placeholder. | Upload the correct replacement photo in GoBase and verify it on the live product page. |
| BEA-02 | Exact Bea Luxe inventory | The source catalog supplied availability flags for imported products. Counts must be supplied by the store, so available items without counts need stock entered before confirming orders. | Have the store manager enter actual quantities for the affected items and verify stock and order confirmation on a test item. |

## Intentionally deferred

| ID | Item | What is pending | When to revisit |
| --- | --- | --- | --- |
| WP-01 | WordPress background sync | The pilot supports manual post and page editing, connection checks, and revocation. The original plan's background polling or webhook sync was deferred. | After the pilot, decide whether to add scheduled or event-driven sync, with conflict handling and retries. |
| CON-01 | WooCommerce connector | Deferred by request. The current WordPress pilot manages posts and pages. | Revisit when native WooCommerce products, inventory, and orders become priorities. |
| CON-02 | Wix Stores connector | Discussed as another pilot and deferred by request. | Revisit when a Wix test site is available and this connector is prioritized. |
| EXP-01 | GoBase expansion materials | Review incoming files and messages before turning them into implementation tasks. Expansion stays on hold while the original release work wraps up. | After review and sprint closeout, agree on the expansion scope and sequence. |

Fieldwork's live publishing, enquiries, and manager invitation flow passed. Hosted authentication and the Collections REST API also passed. Keep their smoke tests in the release checklist so they do not get mistaken for unbuilt features.

The v1 guided setup candidate (`4650d1f`) passed a browser retest against Gobase Test. A storefront imported a product as a draft, preserved its original catalog, published the addition, and accepted an on-site order. A service website imported and published content, accepted an on-site enquiry, and handed it over to an invited client admin. The client could see that enquiry and could not access the storefront. The database access suite and content importer tests also passed.

See the [pilot release runbook](pilot-release.md) for the restore and alert procedures.
