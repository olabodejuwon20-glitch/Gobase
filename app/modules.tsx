import { uploadImage } from "./upload-image";
import { validImage } from "./image-validation";
import { CopyText } from "./roles";
import { useState, useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  Database,
  Files,
  ImageIcon,
  Inbox,
  KeyRound,
  Settings,
  Link2,
  LayoutGrid,
  Plus,
} from "lucide-react";
import Integrations from "./integrations";
import Store from "./store";
import Setup, { SetupSite } from "./setup";
import { ShoppingBag, SlidersHorizontal } from "lucide-react";
import Connector from "./wordpress";
import ContentImporter from "./content-importer";
import Shopify from "./shopify";
type Field = { name: string; type: string; required: boolean };
type Item = {
  site?: string;
  env?: string;
  id: string;
  title: string;
  kind: string;
  parent: string;
  updated: string;
  published: boolean;
  data: Record<string, any>;
};
const tabs: Record<string, [string, typeof Database]> = {
  home: ["Overview", LayoutGrid],
  integrate: ["Integrations", Link2],
  store: ["Store", ShoppingBag],
  setup: ["Setup", SlidersHorizontal],
  collection: ["Collections", Database],
  entry: ["Content", Files],
  media: ["Media", ImageIcon],
  form: ["Forms", Inbox],
  key: ["API keys", KeyRound],
  sync: ["WordPress", Link2],
  settings: ["Settings", Settings],
};
const names: Record<string, string> = {
  collection: "collection",
  form: "form",
  entry: "entry",
  record: "record",
  key: "key",
  media: "image",
};
const initial: Field = { name: "", type: "text", required: true };
export function Inputs({
  fields,
  data = {},
}: {
  fields: Field[];
  data?: Item["data"];
}) {
  return fields.map((f) => (
    <label key={f.name}>
      {f.name}
      {f.required ? " *" : ""}
      <input
        name={"f_" + f.name}
        type={f.type}
        step={f.type === "number" ? "any" : undefined}
        maxLength={4000}
        required={f.required}
        defaultValue={data[f.name]}
      />
    </label>
  ));
}
function checked<T>(r: { data: T; error: any }) {
  if (r.error) throw r.error;
  return r.data;
}
// Read private media in the caller's current session. Drop the local URL on close or navigation.
function PrivatePreview({
  api,
  path,
  close,
}: {
  api: SupabaseClient;
  path: string;
  close: () => void;
}) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let local = "";
    async function read() {
      try {
        const { data, error } = await api.storage
          .from("gobase")
          .download(
            path,
            { cacheNonce: crypto.randomUUID() },
            { cache: "no-store", signal: controller.signal },
          );
        if (controller.signal.aborted) return;
        if (error || !data) throw Error();
        local = URL.createObjectURL(data);
        setSrc(local);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void read();
    return () => {
      controller.abort();
      if (local) URL.revokeObjectURL(local);
    };
  }, [api, path]);
  return (
    <>
      {failed ? (
        <p role="status">
          Image unavailable. Check your access or refresh the page.
        </p>
      ) : src ? (
        <img alt="Media preview" src={src} />
      ) : (
        <p role="status">Opening image…</p>
      )}
      <button onClick={close}>Close preview</button>
    </>
  );
}
export default function Modules({
  api,
  site,
  owner,
  role = "Viewer",
  start,
  refresh,
  invite,
}: {
  api: SupabaseClient;
  site: SetupSite;
  owner: boolean;
  role?: string;
  start: string;
  refresh: () => Promise<void>;
  invite: () => void;
}) {
  const [tab, switchTo] = useState(start),
    [env, change] = useState("Production"),
    [rows, set] = useState<Item[]>([]),
    [loading, load] = useState(true),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [parent, select] = useState(""),
    [editing, edit] = useState<Item | null>(null),
    [fields, define] = useState<Field[]>([]),
    [search, find] = useState(""),
    [status, filter] = useState("All"),
    [secret, reveal] = useState(""),
    [preview, view] = useState(""),
    [revision, reload] = useState(0);
  const [guidedImport, setGuidedImport] = useState<"store" | "entry">();
  useEffect(() => {
    let active = true;
    load(true);
    set([]);
    async function read() {
      const list: Item[] = [];
      for (let offset = 0; ; offset += 500) {
        const batch =
          checked(
            await api
              .from("items")
              .select("*")
              .eq("site", site.id)
              .eq("env", env)
              .order("updated", { ascending: false })
              .order("id")
              .range(offset, offset + 499),
          ) || [];
        list.push(...batch);
        if (batch.length < 500) break;
      }
      if (active) {
        set(list);
        load(false);
      }
    }
    read().catch((e) => {
      if (active) {
        say(e.message);
        load(false);
      }
    });
    return () => {
      active = false;
    };
  }, [env, site.id, revision, api]);
  const root = rows.find((r) => r.id === parent),
    kind = root ? (tab === "form" ? "submission" : "record") : tab;
  const admin = role === "Client admin";
  const writer =
    owner ||
    admin ||
    (role === "Content editor" && ["entry", "media"].includes(kind));
  const visible = Object.keys(tabs).filter(
    (k) =>
      (owner ||
        (admin && k === "store") ||
        !["key", "settings", "sync", "setup", "store", "integrate"].includes(
          k,
        )) &&
      (["home", "settings", "setup", "sync", "integrate"].includes(k) ||
        site.modules?.includes(k) ||
        (!site.modules && k !== "store")) &&
      (k !== "sync" ||
        (["WordPress", "Shopify"].includes(site.platform) &&
          env === "Production")),
  );
  const items = rows.filter(
    (r) => r.kind === kind && (r.parent || "") === parent,
  );
  function nav(k: string, p = "") {
    setGuidedImport(undefined);
    const params = new URLSearchParams(location.search);
    if (params.get("module") !== k) {
      params.set("module", k);
      history.pushState(null, "", "?" + params);
    }
    switchTo(k);
    edit(null);
    select(p);
    find("");
    filter("All");
    say("");
    view("");
    reveal("");
  }
  function open(r?: Item) {
    edit(
      r || {
        id: "",
        kind,
        title: "",
        data: {},
        published: false,
        parent,
        updated: "",
      },
    );
    define(r?.data.fields || [{ ...initial }]);
    say("");
    view("");
    reveal("");
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await fn();
      reload((x) => x + 1);
      await refresh();
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const bucket = api.storage.from("gobase");
  async function save(form: FormData) {
    const value = (k: string) => String(form.get(k) || "").trim();
    const title = value("title");
    if (tab === "settings") {
      checked(
        await api
          .from("sites")
          .update({ name: title, domain: value("domain").toLowerCase() })
          .eq("id", site.id)
          .select()
          .single(),
      );
      say("Website saved.");
      return;
    }
    const data: Item["data"] = {};
    if (["collection", "form"].includes(kind)) {
      data.fields = fields;
      if (kind === "form") data.message = value("message");
    }
    if (kind === "entry") {
      data.slug = value("slug");
      data.body = value("body");
      data.cover = value("cover");
    }
    if (kind === "record")
      for (const f of root!.data.fields) data[f.name] = value("f_" + f.name);
    let key = "";
    if (kind === "key") {
      key =
        "gb_" +
        Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) =>
          x.toString(16).padStart(2, "0"),
        ).join("");
      data.hash = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
        ),
        (x) => x.toString(16).padStart(2, "0"),
      ).join("");
      data.scope = value("scope");
    }
    if (kind === "media") {
      const file = form.get("image") as File;
      if (!(await validImage(file)))
        throw Error("Choose a PNG, JPEG or WebP up to 5 MB.");
      const uploaded = await uploadImage(api, site.id, "gobase", env, file);
      data.path = uploaded.path;
      data.alt = value("alt");
      data.bytes = uploaded.bytes;
    }
    const values = { title, data, published: form.has("live") };
    const table = api.from("items");
    const result = await (
      editing?.id
        ? table
            .update(values)
            .eq("id", editing.id)
            .eq("updated", editing.updated)
        : table.insert({
            ...values,
            site: site.id,
            env,
            kind,
            parent: parent || null,
          })
    )
      .select()
      .single();
    if (result.error && data.path) await bucket.remove([data.path]);
    checked(result);
    nav(tab, parent);
    reveal(key);
    say(
      key
        ? "Copy this key now. It will only appear once."
        : "Saved to " + env + ".",
    );
  }
  function remove(r: Item) {
    if (
      !confirm(
        (r.kind === "key" ? "Revoke " : "Delete ") +
          r.title +
          "? " +
          (["form", "collection"].includes(kind)
            ? "All associated data will also be deleted."
            : ""),
      )
    )
      return;
    run(async () => {
      if (kind === "media") {
        if (rows.some((x) => x.kind === "entry" && x.data.cover === r.id))
          throw Error("Remove this cover from content first.");
        checked(await bucket.remove([r.data.path]));
      }
      checked(
        await api
          .from("items")
          .delete()
          .eq("id", r.id)
          .eq("updated", r.updated)
          .select()
          .single(),
      );
      nav(tab, parent);
      say("Removed.");
    });
  }
  return (
    <div className="studio">
      <div className="siteTop">
        <div>
          <small>
            {site.purpose} · {site.platform} · {site.domain}
          </small>
          <h1>{site.name}</h1>
        </div>
        {owner && (
          <select
            aria-label="Environment"
            disabled={busy}
            value={env}
            onChange={(e) => {
              change(e.target.value);
              nav("home");
            }}
          >
            {["Production", "Staging", "Development"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
      </div>
      <nav>
        {visible.map((k) => {
          const [label, Icon] = tabs[k];
          const name = k === "sync" ? site.platform : label;
          return (
            <button
              key={k}
              disabled={busy}
              aria-pressed={tab === k}
              onClick={() => {
                if (k === "integrate") change("Production");
                nav(k);
              }}
            >
              <Icon />
              {name}
            </button>
          );
        })}
      </nav>
      {message && <p aria-live="polite">{message}</p>}
      {secret && (
        <section>
          <code>{secret}</code>
          <button onClick={() => reveal("")}>Hide key</button>
        </section>
      )}
      {loading ? (
        <p>Loading website…</p>
      ) : !visible.includes(tab) ? (
        <section>
          <p>This module is unavailable for this website or role.</p>
          <button onClick={() => nav("home")}>Overview</button>
        </section>
      ) : tab === "integrate" ? (
        <Integrations
          site={site}
          api={api}
          refresh={refresh}
          invite={invite}
          keys={() => nav("key")}
          navigate={(module, migration) => {
            nav(module);
            if (migration && (module === "store" || module === "entry"))
              setGuidedImport(module);
          }}
          forms={
            env === "Production"
              ? rows.filter((r) => r.kind === "form" && r.published)
              : []
          }
        />
      ) : tab === "setup" ? (
        <section>
          <Setup
            api={api}
            existing={site}
            done={async () => {
              await refresh();
              nav("home");
            }}
          />
        </section>
      ) : tab === "store" ? (
        <Store
          technical={owner}
          guidedImport={guidedImport === "store"}
          key={site.id + env}
          api={api}
          site={site}
          env={env}
          refresh={refresh}
        />
      ) : tab === "home" ? (
        <>
          <div className="siteGrid">
            {visible
              .filter((k) => !["home", "settings", "setup"].includes(k))
              .map((k) => {
                const [label, Icon] = tabs[k];
                const name = k === "sync" ? site.platform : label;
                return (
                  <button
                    key={k}
                    onClick={() => {
                      if (k === "integrate") change("Production");
                      nav(k);
                    }}
                  >
                    <i>
                      <Icon />
                    </i>
                    {name}
                    <strong>
                      {k === "integrate" || k === "sync" || k === "store"
                        ? "→"
                        : rows.filter((r) => r.kind === k).length}
                    </strong>
                  </button>
                );
              })}
          </div>
          <section>
            <h2>Website access</h2>
            <p>
              {owner ? "Owner" : role} · {env}
            </p>
            {owner && <button onClick={invite}>Invite teammate</button>}
          </section>
        </>
      ) : tab === "sync" && site.platform === "Shopify" ? (
        <Shopify key={site.id} api={api} site={site.id} domain={site.domain} />
      ) : tab === "sync" ? (
        <Connector
          key={site.id + site.domain + env}
          domain={site.domain}
          history={items.map(
            (i) => i.title + " · " + new Date(i.updated).toLocaleString(),
          )}
          log={async (title) => {
            checked(
              await api
                .from("items")
                .insert({ site: site.id, env, kind: "sync", title }),
            );
            set((old) => [
              {
                kind: "sync",
                title,
                updated: new Date().toISOString(),
              } as Item,
              ...old,
            ]);
            await refresh();
          }}
        />
      ) : editing || tab === "settings" ? (
        <section>
          <form
            key={editing?.id || tab}
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              run(() => save(form));
            }}
          >
            <h2>
              {editing
                ? (editing.id ? "Edit " : "New ") + names[kind]
                : "Website settings"}
            </h2>
            <label>
              {editing ? "Title" : "Website name"}
              <input
                required
                name="title"
                maxLength={editing ? 160 : 64}
                defaultValue={editing?.title ?? site.name}
              />
            </label>
            {tab === "settings" && (
              <label>
                Domain
                <input name="domain" required defaultValue={site.domain} />
              </label>
            )}
            {["collection", "form"].includes(kind) && (
              <>
                <small>
                  Use letters, numbers and underscores. Fields lock once data
                  exists.
                </small>
                {fields.map((f, i) => (
                  <div className="fieldRow" key={i}>
                    <input
                      aria-label="Field name"
                      placeholder="Field name"
                      required
                      pattern="[A-Za-z][A-Za-z0-9_]{0,39}"
                      value={f.name}
                      onChange={(e) =>
                        define(
                          fields.map((x, j) =>
                            i === j ? { ...x, name: e.target.value } : x,
                          ),
                        )
                      }
                    />
                    <select
                      aria-label="Field type"
                      value={f.type}
                      onChange={(e) =>
                        define(
                          fields.map((x, j) =>
                            i === j ? { ...x, type: e.target.value } : x,
                          ),
                        )
                      }
                    >
                      {["text", "email", "number", "date"].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    <label>
                      <input
                        type="checkbox"
                        checked={f.required}
                        onChange={() =>
                          define(
                            fields.map((x, j) =>
                              i === j ? { ...x, required: !x.required } : x,
                            ),
                          )
                        }
                      />{" "}
                      Required
                    </label>
                    <button
                      type="button"
                      disabled={fields.length === 1}
                      onClick={() => define(fields.filter((_, j) => j !== i))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  disabled={fields.length >= 30}
                  onClick={() => define([...fields, { ...initial }])}
                >
                  Add field
                </button>
              </>
            )}
            {kind === "form" && (
              <label>
                Success message
                <input
                  name="message"
                  required
                  defaultValue={
                    editing?.data.message || "Thank you for your response."
                  }
                />
              </label>
            )}
            {kind === "record" && (
              <Inputs fields={root!.data.fields} data={editing?.data} />
            )}
            {kind === "media" && (
              <>
                <input
                  type="file"
                  name="image"
                  required
                  accept="image/jpeg,image/png,image/webp"
                />
                <label>
                  Alternative text
                  <input name="alt" required />
                </label>
              </>
            )}
            {kind === "entry" && (
              <>
                <label>
                  Slug
                  <input
                    name="slug"
                    required
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    defaultValue={editing?.data.slug}
                  />
                </label>
                <label>
                  Body
                  <textarea
                    name="body"
                    required
                    defaultValue={editing?.data.body}
                  />
                </label>
                <label>
                  Cover image
                  <select name="cover" defaultValue={editing?.data.cover}>
                    <option value="">None</option>
                    {rows
                      .filter((r) => r.kind === "media")
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={(e) => {
                    const f = new FormData(e.currentTarget.form!);
                    view(
                      preview
                        ? ""
                        : [f.get("title"), f.get("body")].join("\n\n"),
                    );
                  }}
                >
                  {preview ? "Close preview" : "Preview"}
                </button>
                {preview && <article>{preview}</article>}
              </>
            )}
            {kind === "key" && (
              <label>
                API key permissions
                <select name="scope">
                  <option value="entry">Published entries</option>
                  <option value="record">
                    Read published collection records
                  </option>
                  <option value="record_write">
                    Read and write collection records
                  </option>
                </select>
              </label>
            )}
            {["entry", "record", "form"].includes(kind) && (
              <label>
                <input
                  type="checkbox"
                  name="live"
                  defaultChecked={editing?.published}
                />{" "}
                Published
              </label>
            )}
            <div>
              <button className="primary" disabled={busy}>
                Save
              </button>
              <button
                type="button"
                onClick={() => nav(tab === "settings" ? "home" : tab, parent)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section>
          {root && <button onClick={() => nav(tab)}>← {tabs[tab][0]}</button>}
          <div className="siteTop">
            <h2>
              {root
                ? root.title +
                  " / " +
                  (kind === "record" ? "Records" : "Submissions")
                : tabs[tab][0]}{" "}
              · {items.length}
            </h2>
            {writer && names[kind] && (
              <button className="primary" onClick={() => open()}>
                <Plus />
                {kind === "media" ? "Upload image" : "New " + names[kind]}
              </button>
            )}
          </div>
          {kind === "entry" && writer && (
            <ContentImporter
              key={site.id + env}
              api={api}
              site={site.id}
              env={env}
              slugs={items.flatMap((item) =>
                typeof item.data.slug === "string" ? [item.data.slug] : [],
              )}
              lock={wait}
              guided={guidedImport === "entry"}
              onImported={(count) => {
                say(count + " content entries saved as drafts.");
                reload((value) => value + 1);
              }}
            />
          )}
          {kind === "key" && (
            <p>
              Server use only · Scoped to this website and environment
              <code>
                curl -H "Authorization: Bearer $GOBASE_KEY" {location.origin}
                /api/data
              </code>
            </p>
          )}
          <div className="fieldRow">
            <input
              placeholder="Search"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            {["form", "entry", "record"].includes(kind) && (
              <select value={status} onChange={(e) => filter(e.target.value)}>
                {["All", "Published", "Draft"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
          </div>
          {!items.length && (
            <p>
              No{" "}
              {kind === "media"
                ? "images"
                : kind === "entry"
                  ? "entries"
                  : kind + "s"}{" "}
              in {env} yet.
            </p>
          )}
          {items
            .filter(
              (r) =>
                r.title.toLowerCase().includes(search.toLowerCase()) &&
                (status === "All" || r.published === (status === "Published")),
            )
            .map((r) => (
              <div key={r.id} className="itemLine">
                <div>
                  <strong>{r.title}</strong>
                  <small>
                    {new Date(r.updated).toLocaleString()} ·{" "}
                    {kind === "key"
                      ? r.data.scope
                      : kind === "media"
                        ? Math.ceil(r.data.bytes / 1024) + " KB"
                        : ["entry", "record", "form"].includes(kind)
                          ? r.published
                            ? "Published"
                            : "Draft"
                          : env}
                  </small>
                  {["submission", "record"].includes(kind) &&
                    Object.entries(r.data).map(([k, v]) => (
                      <p key={k}>
                        {k} · {String(v)}
                      </p>
                    ))}
                  {kind === "entry" && (
                    <details>
                      <summary>Read entry</summary>
                      <article>{r.data.body}</article>
                    </details>
                  )}
                  {kind === "form" && r.published && (
                    <a href={"/forms/" + r.id} target="_blank" rel="noopener">
                      Open public form ↗
                    </a>
                  )}
                </div>
                {kind === "media" && (
                  <button onClick={() => view(r.id)}>View</button>
                )}
                {kind === "collection" && owner && (
                  <CopyText
                    text={
                      location.origin + "/api/collections/" + r.id + "/records"
                    }
                    label="Copy records API URL"
                  />
                )}
                {(kind === "collection" ||
                  (kind === "form" && (owner || admin))) && (
                  <button onClick={() => nav(tab, r.id)}>
                    {kind === "form" ? "Submissions" : "Records"} ·{" "}
                    {rows.filter((x) => x.parent === r.id).length}
                  </button>
                )}
                {writer && (
                  <>
                    {!["media", "submission", "key"].includes(kind) && (
                      <button onClick={() => open(r)}>Edit</button>
                    )}
                    <button disabled={busy} onClick={() => remove(r)}>
                      {kind === "key" ? "Revoke" : "Delete"}
                    </button>
                  </>
                )}
              </div>
            ))}
          {kind === "media" &&
            preview &&
            rows
              .filter(
                (r) =>
                  r.kind === "media" &&
                  r.id === preview &&
                  r.site === site.id &&
                  r.env === env &&
                  typeof r.data.path === "string",
              )
              .map((r) => (
                <PrivatePreview
                  key={r.id}
                  api={api}
                  path={r.data.path}
                  close={() => view("")}
                />
              ))}
        </section>
      )}
    </div>
  );
}
