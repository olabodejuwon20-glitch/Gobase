import { useState, useRef, useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CopyText } from "./roles";
import type { SetupSite } from "./setup";
function Snippet({ text, label }: { text: string; label: string }) {
  return (
    <div className="snippet">
      <code>{text}</code>
      <CopyText text={text} label={label} />
    </div>
  );
}
export default function Integrations({
  site,
  api,
  forms,
  refresh,
  invite,
  keys,
}: {
  site: SetupSite;
  api: SupabaseClient;
  forms: { id: string; title: string }[];
  refresh: () => Promise<void>;
  invite: () => void;
  keys: () => void;
}) {
  const [section, show] = useState("Quick start"),
    [result, status] = useState(""),
    [busy, wait] = useState(false),
    [probe, check] = useState(""),
    [path, setPath] = useState("/");
  const frame = useRef<HTMLIFrameElement>(null);
  const base = location.origin,
    target = "https://" + site.domain,
    portal = base + "/admin/" + site.id;
  const has = (k: string) => site.modules?.includes(k);
  const commerce = has("store"),
    cms = has("entry") && site.public_content;
  const links = [
    ...(commerce ? [["Products", base + "/api/catalog/" + site.id]] : []),
    ...(cms ? [["Content", base + "/api/content/" + site.id]] : []),
  ];
  const initialize =
    'import { createClient } from "' +
    base +
    '/gobase.js";\nconst site = createClient("' +
    site.id +
    '");';
  const sdk =
    initialize +
    (commerce
      ? "\nconst products = await site.products();\n// Each product includes images, variants and orderUrl."
      : "") +
    (cms
      ? "\nconst entries = await site.content();\n// Use entry.slug, entry.title and entry.body."
      : "");
  const formSnippet = (id: string) => {
    const container = "gobase-form-" + id;
    return [
      '<div id="' + container + '">Loading form…</div>',
      '<script type="module">',
      initialize,
      'const container = document.getElementById("' + container + '");',
      'site.mountForm(container, "' +
        id +
        '").catch(() => { container.textContent = "Form unavailable."; });',
      "</script>",
    ].join("\n");
  };
  const embeds = [
    ...(commerce ? [["Store", base + "/shop/" + site.id]] : []),
    ...forms.map((f) => [f.title, base + "/forms/" + f.id]),
  ];
  const prompt = [
    "Connect the existing frontend for " +
      site.domain +
      " to GoBase. Preserve layout, typography and responsive styles. Keep unrelated features unchanged.",
    "Use this browser ES module, initialized on the page you connect:",
    sdk,
    ...links.map(([name, url]) => name + " JSON: " + url),
    ...(commerce
      ? [
          "Back up existing products first. Export them for GoBase Store > Import & export. Keep existing listings until all IDs, photos, variants, availability and prices are verified in GoBase. Merge by SKU or source ID without duplicates during migration. Use sale ?? price, currency and variant availability. Use site.openOrder(product.id, selectedSku) after site.products() for on-page orders. Keep shoppers on the merchant domain. Never redirect to hosted pages, expose admin links or use the raw JSON orderUrl.",
        ]
      : []),
    ...(cms ? ["Render published entries by slug using textContent."] : []),
    ...forms.flatMap((f) => [
      "Render " +
        f.title +
        " on the website using the following snippet, or use site.form(id) and site.submitForm(id, answers) in the existing UI.",
      formSnippet(f.id),
    ]),
    "Handle loading, errors and empty states. Never expose private keys or render untrusted HTML.",
  ].join("\n");
  useEffect(() => {
    if (!probe) return;
    const nonce = crypto.randomUUID();
    function reply(e: MessageEvent) {
      if (
        e.origin === target &&
        e.source === frame.current?.contentWindow &&
        e.data?.action === "gobase-ready" &&
        e.data.nonce === nonce &&
        e.data.site === site.id
      ) {
        status("SDK responded for this website ID at " + probe);
        check("");
      }
    }
    window.addEventListener("message", reply);
    const timer = setInterval(
      () =>
        frame.current?.contentWindow?.postMessage(
          { action: "gobase-check", site: site.id, nonce },
          target,
        ),
      450,
    );
    const expiry = setTimeout(() => {
      check("");
      status(
        "No SDK response. Check the page path, HTTPS, redirects and whether the website allows embedding. A blocked frame can prevent this check even when the API works.",
      );
    }, 12000);
    return () => {
      clearInterval(timer);
      clearTimeout(expiry);
      window.removeEventListener("message", reply);
    };
  }, [probe, site.id, target]);
  async function test() {
    wait(true);
    status("Testing…");
    try {
      const results = await Promise.all(
        [
          ...links,
          ...forms.map((f) => [f.title, base + "/api/forms/" + f.id]),
        ].map(async ([name, url]) => {
          const r = await fetch(url, { cache: "no-store" });
          if (!r.ok) throw Error(name + " returned " + r.status);
          const body = await r.json();
          return (
            name +
            " · " +
            (body.fields
              ? body.fields.length + " fields"
              : (body.products || body.entries).length + " published")
          );
        }),
      );
      status("API reachable · " + results.join(" · "));
    } catch (e: any) {
      status(e.message);
    } finally {
      wait(false);
    }
  }
  async function toggle() {
    if (
      !site.public_content &&
      !confirm(
        "Make every published production entry’s title, slug and body public, including future entries?",
      )
    )
      return;
    wait(true);
    try {
      const r = await api
        .from("sites")
        .update({ public_content: !site.public_content })
        .eq("id", site.id)
        .select("id")
        .single();
      if (r.error) throw r.error;
      await refresh();
      status("Content visibility updated.");
    } catch (e: any) {
      status(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="integrate">
      <h2>Integration center</h2>
      <p>Connect {site.domain} · Production</p>
      <aside className="handoff">
        <strong>Website admin link</strong>
        <p>
          Owners sign in directly. Invite a Client admin to manage{" "}
          {commerce ? "products, orders and content" : "content"} without
          developer settings. The link alone grants no access.
        </p>
        <Snippet text={portal} label="Copy admin link" />
        <a href={portal} target="_blank" rel="noopener">
          Open website admin ↗
        </a>{" "}
        <button onClick={invite}>Invite manager</button>
      </aside>
      <div className="shopnav">
        {[
          "Quick start",
          "SDK & API",
          "Embeds",
          "AI prompt",
          "Test connection",
          "Client access",
        ].map((n) => (
          <button
            key={n}
            aria-pressed={section === n}
            onClick={() => {
              show(n);
              status("");
              check("");
            }}
          >
            {n}
          </button>
        ))}
      </div>
      {section === "Quick start" && (
        <>
          <h3>1. Choose what to publish</h3>
          <p>
            {commerce ? "Published production products are public. " : ""}
            Private API keys stay on your server.
          </p>
          {has("entry") && (
            <>
              <p>
                Public content · {cms ? "On" : "Off"} · Includes all published
                production titles, slugs and text. Media files stay private.
              </p>
              <button disabled={busy} onClick={toggle}>
                {cms ? "Disable public content" : "Enable public content"}
              </button>
            </>
          )}
          <h3>2. Connect your website</h3>
          <p>
            Use the SDK or API to connect the modules you enabled in Setup. The
            AI prompt includes the code for this website. Your source code stays
            with you.
          </p>
          <button className="primary" onClick={() => show("SDK & API")}>
            Get integration code
          </button>
          <h3>3. Give your client access</h3>
          <button onClick={() => show("Client access")}>
            Open access options
          </button>
        </>
      )}
      {section === "SDK & API" && (
        <>
          <h3>Browser SDK</h3>
          <p>
            Paste inside an HTML page or import the module in JavaScript. The
            website ID is public.
          </p>
          <Snippet
            text={'<script type="module">\n' + sdk + "\n</script>"}
            label="Copy SDK snippet"
          />
          <a href={base + "/gobase.js"} target="_blank" rel="noopener">
            View SDK source ↗
          </a>
          {links.map(([name, url]) => (
            <div key={name}>
              <h3>{name} · GET</h3>
              <Snippet text={url} label={"Copy " + name + " URL"} />
            </div>
          ))}
          {forms.map((f) => (
            <div key={f.id}>
              <h3>{f.title} · On-site form</h3>
              <p>
                Paste this snippet to render the form on your website. You can
                also call site.form(id) for the fields and site.submitForm(id,
                answers) from your own form.
              </p>
              <Snippet text={formSnippet(f.id)} label="Copy on-site form" />
            </div>
          ))}
          {has("key") && (
            <>
              <h3>Server API · Published entries or records</h3>
              <p>
                Create a scoped key in the intended environment. Store it as
                GOBASE_KEY on the server. Append ?id= with the record or
                collection ID to filter. Up to 100 results.
              </p>
              <Snippet
                text={
                  'curl -H "Authorization: Bearer $GOBASE_KEY" ' +
                  base +
                  "/api/data"
                }
                label="Copy server example"
              />
              {has("collection") && (
                <p>
                  To manage records over REST, copy the records API URL from a
                  collection and use a key with collection write access. This
                  key can also read drafts in its own environment.
                </p>
              )}
              <button onClick={keys}>Manage keys</button>
            </>
          )}
        </>
      )}
      {section === "Embeds" && (
        <>
          {!embeds.length && (
            <p>Publish a form or enable Store to get an HTML embed.</p>
          )}
          {embeds.map(([name, url]) => (
            <div key={url}>
              <h3>{name}</h3>
              <Snippet
                text={
                  '<iframe src="' +
                  url +
                  '" title="GoBase" width="100%" height="780" style="border:0"></iframe>'
                }
                label="Copy embed"
              />
              <a href={url} target="_blank" rel="noopener">
                Preview ↗
              </a>
            </div>
          ))}
        </>
      )}
      {section === "AI prompt" && (
        <>
          <p>
            Paste into your website builder. Review changes before publishing.
          </p>
          <Snippet text={prompt} label="Copy prompt" />
        </>
      )}
      {section === "Test connection" && (
        <>
          <h3>Test public data</h3>
          {links.length || forms.length ? (
            <button onClick={test} disabled={busy || !!probe}>
              Test API
            </button>
          ) : (
            <p>Enable a public feed or publish a form to test its API.</p>
          )}
          <h3>Check the installed SDK</h3>
          <p>
            Enter the page path on {target} after publishing your snippet. This
            checks for the SDK response in your browser. It does not establish
            domain ownership.
          </p>
          <label>
            Page path
            <input value={path} onChange={(e) => setPath(e.target.value)} />
          </label>
          <button
            disabled={!!probe || busy}
            onClick={() => {
              try {
                const u = new URL(path, target);
                if (u.origin !== target) throw Error();
                status("Waiting for SDK…");
                check(u.href);
              } catch {
                status("Use a path on the registered domain.");
              }
            }}
          >
            Check website
          </button>
          {probe && (
            <iframe
              hidden
              title="SDK check"
              ref={frame}
              sandbox="allow-scripts allow-same-origin"
              referrerPolicy="no-referrer"
              src={probe}
            />
          )}
        </>
      )}
      {section === "Client access" && (
        <>
          <h3>Website admin login</h3>
          <p>
            Share this address with your client. They also need a private
            invitation code for first access. Choose Client admin to let them
            manage the modules enabled for this website.
          </p>
          <Snippet text={portal} label="Copy admin URL" />
          <button className="primary" onClick={invite}>
            Invite client
          </button>{" "}
          <a href={portal} target="_blank" rel="noopener">
            Preview admin ↗
          </a>
        </>
      )}
      {result && <p aria-live="polite">{result}</p>}
    </section>
  );
}
