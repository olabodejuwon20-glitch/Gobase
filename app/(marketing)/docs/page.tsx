import { BookOpen } from "lucide-react";
import { Intro, NextStep } from "../shared";
import { Sample } from "./sample";
import { siteUrl } from "../../site-info";
import s from "../marketing.module.css";
export const metadata = {
  title: "Developer documentation | GoBase",
  description:
    "Register a website, use the browser SDK, embed a form, load products and call the GoBase Collections REST API.",
};
const init =
  'import { createClient } from "' +
  siteUrl +
  '/gobase.js";\n\nconst site = createClient("YOUR_WEBSITE_UUID");\n';
export default function Docs() {
  return (
    <>
      <Intro
        label="Documentation"
        title="Connect your first website."
        icon={BookOpen}
      >
        Start with one published entry, check the result in your browser and add
        a form or store when you need it.
      </Intro>
      <div className={s.content}>
        <div className={s.docs}>
          <nav aria-label="Documentation sections">
            <a href="#setup">Quickstart</a>
            <a href="#content">Content SDK</a>
            <a href="#forms">Forms</a>
            <a href="#store">Store</a>
            <a href="#api">Collections API</a>
            <a href="#import">Imports</a>
            <a href="#handoff">Client handoff</a>
          </nav>
          <div>
            <article id="setup">
              <h2>Quickstart</h2>
              <ol>
                <li>
                  Sign in, create a workspace and select{" "}
                  <strong>Add website</strong>. Enter a domain you manage and
                  choose GoBase for a custom frontend.
                </li>
                <li>
                  Enable Content in Setup. On a test site, create a sample entry
                  in Production and publish it. Enable public content in
                  Integrations.
                </li>
                <li>
                  Copy the public website ID from Integrations → SDK &amp; API.
                  Replace the placeholder in the example below.
                </li>
              </ol>
              <p>
                Run the browser examples in a JavaScript module after the page
                has loaded. Each example stands on its own. Keep private keys on
                your server.
              </p>
            </article>
            <article id="content">
              <h2>Read published content</h2>
              <Sample
                language="JavaScript"
                code={
                  init +
                  "const entries = await site.content();\nconsole.table(entries);"
                }
              />
              <p>
                Check your browser console for the entry title, slug and body.
                If the list is empty, check the environment and publication
                state. Use <strong>Test connection</strong> in Integrations to
                verify your setup.
              </p>
            </article>
            <article id="forms">
              <h2>Embed a form</h2>
              <p>
                Enable Forms, add fields and publish the form. Place{" "}
                <code>{'<div id="enquiry"></div>'}</code> where the form should
                appear. Copy its public ID into the snippet.
              </p>
              <Sample
                language="JavaScript"
                code={
                  init +
                  'await site.mountForm(\n  document.querySelector("#enquiry"),\n  "YOUR_FORM_UUID"\n);'
                }
              />
              <p>
                Submit fictional details on a test site. Check Forms →
                Submissions as the owner or client admin. Unpublish the form to
                stop submissions.
              </p>
            </article>
            <article id="store">
              <h2>Load a product catalogue</h2>
              <p>
                Enable Store and publish a product in Production. Use the
                returned product IDs and variant SKUs to build your product
                list.
              </p>
              <Sample
                language="JavaScript"
                code={
                  init +
                  "const products = await site.products();\nconsole.table(products);\n\n// Inside your order button handler, call\n// site.openOrder(product.id, selectedSku);"
                }
              />
              <p>
                Load products before opening an order. The form records a
                request. Collect payment separately.
              </p>
            </article>
            <article id="api">
              <h2>Collections REST API</h2>
              <p>
                Enable Collections and API keys. Create a collection, define its
                fields and copy the records API URL. Create a read key in the
                same website and environment. Store it in your server’s{" "}
                <code>GOBASE_KEY</code> environment variable.
              </p>
              <Sample
                language="Shell"
                code={
                  'curl --fail-with-body \\\n  -H "Authorization: Bearer $GOBASE_KEY" \\\n  "' +
                  siteUrl +
                  '/api/collections/YOUR_COLLECTION_UUID/records?limit=20"'
                }
              />
              <p>
                Read <code>records</code> from the JSON response. Pass{" "}
                <code>nextCursor</code> as the next request’s{" "}
                <code>cursor</code> until it returns null. The page size is
                1–100.
              </p>
              <p>
                A write key can read drafts, POST new records, and PATCH or
                DELETE a record at <code>/records/RECORD_UUID</code>. Send JSON
                for writes. Field names must match your schema and field values
                must be strings.
              </p>
              <Sample
                language="JSON · New draft"
                code={JSON.stringify(
                  {
                    title: "Consultation",
                    data: { Duration: "30" },
                    published: false,
                  },
                  null,
                  2,
                )}
              />
              <p>
                For 401, check the key. For 403, check its scope. For 404,
                verify the collection and environment. For 429, wait for the
                Retry-After interval. Include the X-Request-ID header when
                contacting support.
              </p>
            </article>
            <article id="import">
              <h2>Import existing work</h2>
              <p>
                Use Migrate content for a CSV or JSON array with title, slug and
                body fields. Keep each batch under 1 MB and at most 500 entries.
                Review duplicates, save drafts and move images separately. For
                products, use Migrate products and confirm stock before
                publishing.
              </p>
            </article>
            <article id="handoff">
              <h2>Invite the client</h2>
              <p>
                In Team, choose the website, invited email and{" "}
                <a href="/security">role</a>. Share the admin link and one-time
                invitation code privately. The recipient must sign in with the
                invited email and redeem the code within 24 hours.
              </p>
            </article>
          </div>
        </div>
      </div>
      <NextStep title="Stuck on setup?" href="/support" label="Get help" />
    </>
  );
}
