# GoBase V1 handover

## 2026-12-25 · Public website

- The signed-out homepage now links to the integration guides, showcases the Fieldwork website demo, explains client permissions and answers common questions. Existing signup, sign-in, audience selection and product previews remain in place.
- Ten new pages in `app/(marketing)` cover features, solutions, integrations, pricing, security, developer documentation, FAQs, about, contact and the changelog. Public pages share navigation, a footer and a branded 404. Search and sharing assets use the current public hostname in `app/site-info.ts`.
- Public pricing remains pending. For questions, Contact directs visitors to the existing ticket flow and displays the validated `GOBASE_SUPPORT_EMAIL` when configured at build time. No public inbox was configured locally. The policy pages retain draft labels and noindex.
- Local production build, TypeScript, 18 Node tests, six response-header checks and the registration, console and support fixtures passed. Chromium tested 16 public pages at widths of 360, 768, 1080 and 1440 pixels. All 453 internal page and anchor references resolved. The test also covers mobile menus, the interactive product tour, FAQs, the Fieldwork image, registration from a secondary page, the pilot contact path and the 404 page.
- To reproduce signed-out browser checks, use the public Supabase fixtures from `.github/workflows/security.yml` at build and start, then run `tests/landing_ui.py`, `tests/auth_ui.py` and `tests/console_ui.py` with the existing Playwright environment. Without Supabase configuration the root still opens the local demo workspace.
- Before public launch, configure and verify the monitored inbox, confirm pilot terms and operator identity, review the policy drafts and check the external demonstration site. Update the public origin and SDK examples on any domain change. No deployment or external messages were sent.

## 2026-12-25 · REL-06 local checks complete

The starting checkout matched GitHub `main` at `518435f` on the local `work` branch. Recent changes added an availability notification drill, session-bound media previews and stricter session checks. The [launch checklist](docs/v1-launch.md) lists REL-06 as the first open engineering task. Public launch still requires approval. Expansion work stays on `next/roadmap`.

### Changes

- Extended `npm test` with [permission checks](tests/permissions.mjs) after all current migrations. The [role matrix](docs/v1-launch.md#additional-local-tenant-isolation-evidence) covers separate workspaces, sibling sites, three environments, membership revocation and session expiry. Tests also check API key scope and owner-only activity history.
- Routed form and order preflights through the existing API audit wrapper. Public catalog, content, form and order handlers retain their cross-origin headers on unexpected errors. Browsers can read the generated `X-Request-ID` and operators can match it to a `gobase.api` event. Private routes keep their existing access rules.
- Corrected the [pilot runbook](docs/pilot-release.md) to describe authenticated previews. No schema, role, dependency or deployment changes were needed.

### Verified locally

Run from the repository root with Node 24. The demo build uses no Supabase credentials.

| Check | Result |
| --- | --- |
| `npm test` | PGlite access suite and final role matrix passed |
| `node --test tests/{audit,availability,content-import,images,security}.mjs` in Bash | 18 passed |
| `npm run build` | Next.js production build and TypeScript passed |
| `npm start -- -H 127.0.0.1 -p 3181`, then `node --test tests/headers.mjs` in another terminal | 6 passed. Four additional requests each matched one server log event by ID, method, route and status |
| Demo on port 3000 with `/workspace/.venvs/gobase/bin/python tests/ui.py` | Chromium passed the demo workflow and responsive checks |

An additional cross-origin Chromium check read request IDs on rejected form and order submissions (400) and on catalog and content failures (500 expected without Supabase). These checks exercise error handling. Successful hosted reads still require staging.

### Next work

1. **REL-06 hosted verification.** Check staging migrations through `20261221180000_security_controls.sql` and use disposable accounts to repeat the matrix. Check fresh media downloads after revocation, any legacy signed URL expiry and request IDs in deployed logs. Direct Supabase operations use separate logs. Confirm their required audit scope against the original PRD, which was unavailable in this checkout.
2. **REL-01/02 monitoring.** Confirm whether the latest drill reached an assigned operator. Verify recurring runs, repeat-alert handling, recovery and error thresholds. A drill commit alone cannot confirm receipt. No external alerts were sent during this work.
3. Follow the [backlog](docs/backlog.md) for the approved restore target, retention and support decisions, signup and sender verification, and release sign-off. No hosted data or deployment was changed.
