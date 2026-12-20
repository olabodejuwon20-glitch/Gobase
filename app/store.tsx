import StoreEmailSettings from "./store-email-settings";
import Importer from "./importer";
import { migrated } from "./product-image";
import { useState, useEffect, FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SetupSite } from "./setup";
import {
  Upload,
  Mail,
  Plus,
  Package,
  ShoppingBag,
  Users,
  Boxes,
  Link2,
  ImageIcon,
} from "lucide-react";
type Variant = {
  sku: string;
  size: string;
  color: string;
  stock: number;
  untracked?: boolean;
};
type Product = {
  id: string;
  title: string;
  description: string;
  category: string;
  price: number;
  sale: number | null;
  currency: string;
  variants: Variant[];
  images: string[];
  featured?: boolean;
  published: boolean;
  updated: string;
};
type Order = {
  id: string;
  title: string;
  sku: string;
  quantity: number;
  selection: string;
  total: number;
  currency: string;
  customer: string;
  email: string;
  delivery: string;
  paid: boolean;
  status: string;
  created: string;
};
const variant = { sku: "", size: "", color: "", stock: 0 };
const blank: Product = {
  id: "",
  title: "",
  description: "",
  category: "",
  price: 0,
  sale: null,
  currency: "NGN",
  variants: [variant],
  images: [],
  published: false,
  updated: "",
};
const money = (n: number, c: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency: c }).format(n);
const actions: Record<string, string[]> = {
  Requested: ["Confirmed", "Cancelled"],
  Confirmed: ["Shipped", "Cancelled"],
  Shipped: ["Completed"],
  Completed: [],
  Cancelled: [],
};
const sections = [
  "Products",
  "Inventory",
  "Orders",
  "Customers",
  "Connect",
  "Import & export",
  "Order emails",
];
export default function Store({
  api,
  site,
  env,
  refresh,
  technical = true,
  guidedImport = false,
}: {
  technical?: boolean;
  guidedImport?: boolean;
  api: SupabaseClient;
  site: SetupSite;
  env: string;
  refresh: () => Promise<void>;
}) {
  const [products, list] = useState<Product[]>([]),
    [orders, inbox] = useState<Order[]>([]),
    [page, go] = useState(guidedImport ? "Import & export" : "Products"),
    [draft, edit] = useState<Product | null>(null),
    [files, pick] = useState<File[]>([]),
    [search, find] = useState(""),
    [category, filter] = useState(""),
    [note, say] = useState(""),
    [busy, wait] = useState(false),
    [ready, start] = useState(false);
  const prod = env === "Production";
  const bucket = api.storage.from("catalog");
  const image = (path: string) =>
    migrated(path) ?? bucket.getPublicUrl(path).data.publicUrl;
  const url = location.origin + "/shop/" + site.id;
  const endpoint = location.origin + "/api/catalog/" + site.id;
  async function read() {
    async function all(table: string, sort: string) {
      const rows = [];
      for (let i = 0; ; i += 500) {
        let q = api.from(table).select("*").eq("site", site.id);
        if (table === "products") q = q.eq("env", env);
        const { data, error } = await q
          .order(sort, { ascending: false })
          .order("id")
          .range(i, i + 499);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 500) return rows;
      }
    }
    const [ps, os] = await Promise.all([
      all("products", "updated"),
      prod ? all("store_orders", "created") : Promise.resolve([]),
    ]);
    list(ps);
    inbox(os);
    start(true);
  }
  useEffect(() => {
    read().catch((e) => say(e.message));
  }, [env, site.id]);
  function nav(name: string) {
    go(name);
    find("");
    filter("");
    edit(null);
    pick([]);
    say("");
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await fn();
      await read();
      await refresh();
    } catch (e: any) {
      say(
        e.code === "PGRST116"
          ? "This item changed. Refresh before editing again."
          : e.code === "23503"
            ? "This product has orders. Unpublish it to preserve order history."
            : e.message,
      );
    } finally {
      wait(false);
    }
  }
  function modify(i: number, patch: Partial<Variant>) {
    if (draft)
      edit({
        ...draft,
        variants: draft.variants.map((v, j) =>
          i === j ? { ...v, ...patch } : v,
        ),
      });
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft) return;
    const form = new FormData(e.currentTarget),
      val = (k: string) => String(form.get(k) || "").trim();
    run(async () => {
      const variants = draft.variants.map((v) => ({
        ...v,
        sku: v.sku.trim().toUpperCase(),
        size: v.size.trim(),
        color: v.color.trim(),
      }));
      if (new Set(variants.map((v) => v.sku)).size !== variants.length)
        throw Error("Give each variant a different SKU.");
      if (files.length + draft.images.length > 8)
        throw Error("Up to eight photos per product.");
      if (
        files.some(
          (f) =>
            f.size > 5242880 ||
            !["image/jpeg", "image/png", "image/webp"].includes(f.type),
        )
      )
        throw Error("Choose PNG, JPEG or WebP photos up to 5 MB each.");
      if (val("sale") && Number(val("sale")) >= Number(val("price")))
        throw Error("Sale price must be below the regular price.");
      const added: string[] = [];
      try {
        for (const f of files) {
          const path = site.id + "/" + crypto.randomUUID();
          const { error } = await bucket.upload(path, f);
          if (error) throw error;
          added.push(path);
        }
        const values = {
          title: val("title"),
          category: val("category"),
          description: val("description"),
          price: Number(val("price")),
          sale: val("sale") ? Number(val("sale")) : null,
          currency: val("currency").toUpperCase(),
          images: [...draft.images, ...added],
          variants,
          featured: form.has("featured"),
          published: form.has("published"),
        };
        const table = api.from("products");
        const r = await (
          draft.id
            ? table
                .update(values)
                .eq("id", draft.id)
                .eq("updated", draft.updated)
            : table.insert({ ...values, site: site.id, env })
        )
          .select("id")
          .single();
        if (r.error) throw r.error;
        const removed =
          products
            .find((p) => p.id === draft.id)
            ?.images.filter(
              (x) => !migrated(x) && !values.images.includes(x),
            ) || [];
        nav("Products");
        say(
          values.published && prod
            ? "Product published."
            : "Product saved in " + env + ".",
        );
        if (removed.length && (await bucket.remove(removed)).error)
          say("Saved. Some old photos could not be removed.");
      } catch (err) {
        if (added.length) await bucket.remove(added);
        throw err;
      }
    });
  }
  function remove(p: Product) {
    if (confirm("Delete " + p.title + " and its photos?"))
      run(async () => {
        const r = await api
          .from("products")
          .delete()
          .eq("id", p.id)
          .eq("updated", p.updated)
          .select("id")
          .single();
        if (r.error) throw r.error;
        if (
          p.images.some((x) => !migrated(x)) &&
          (await bucket.remove(p.images.filter((x) => !migrated(x)))).error
        )
          throw Error("Deleted product. Photo cleanup failed.");
        say("Product removed.");
      });
  }
  function change(o: Order, patch: Partial<Order>) {
    if (
      !confirm(
        (patch.status
          ? "Move order to " + patch.status
          : patch.paid
            ? "Record an offline payment"
            : "Mark as unpaid") + "?",
      )
    )
      return;
    run(async () => {
      const r = await api
        .from("store_orders")
        .update(patch)
        .eq("id", o.id)
        .eq("status", o.status)
        .eq("paid", o.paid)
        .select("id")
        .single();
      if (r.error) throw r.error;
      say("Order updated.");
    });
  }
  const match = (text: string) =>
    text.toLowerCase().includes(search.toLowerCase());
  const shown = products.filter(
    (p) =>
      (!category || p.category === category) &&
      match([p.title, p.category, ...p.variants.map((v) => v.sku)].join(" ")),
  );
  const categories = Array.from(
    new Set(products.map((p) => p.category).filter(Boolean)),
  );
  const visible = orders.filter((o) =>
    match([o.customer, o.email, o.title, o.sku, o.id, o.status].join(" ")),
  );
  const stock = products.flatMap((p) => p.variants);
  const customers = Array.from(new Set(visible.map((o) => o.email)));
  return (
    <div className="shop">
      <div className="siteTop">
        <h2>Store · {env}</h2>
        {!draft && (
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                say("");
              })
            }
          >
            Refresh
          </button>
        )}
      </div>
      <div className="shopnav">
        {sections.map((name, i) => {
          const Icon = [
            Package,
            Boxes,
            ShoppingBag,
            Users,
            Link2,
            Upload,
            Mail,
          ][i];
          return (
            (prod || i < 2 || i === 5) &&
            (technical || i !== 4) && (
              <button
                key={name}
                disabled={busy}
                aria-pressed={page === name}
                onClick={() => nav(name)}
              >
                <Icon />
                {name}
                {i === 2
                  ? " · " +
                    orders.filter((o) => o.status === "Requested").length
                  : ""}
              </button>
            )
          );
        })}
      </div>
      {!prod && <p>Only Production has a public catalog and accepts orders.</p>}
      {note && <p role="alert">{note}</p>}
      {!ready ? (
        <p>Loading store…</p>
      ) : page === "Order emails" ? (
        <StoreEmailSettings key={site.id} api={api} site={site.id} />
      ) : page === "Import & export" ? (
        <Importer
          api={api}
          site={site}
          env={env}
          products={products}
          reload={async () => {
            await read();
            await refresh();
          }}
          lock={wait}
          draftOnly={guidedImport}
        />
      ) : draft ? (
        <section>
          <form key={draft.id} onSubmit={save}>
            <h2>{draft.id ? "Edit product" : "New product"}</h2>
            <label>
              Product name
              <input
                required
                name="title"
                maxLength={120}
                defaultValue={draft.title}
                placeholder="Oversized cotton tee"
              />
            </label>
            <label>
              Category
              <input
                name="category"
                list="categories"
                maxLength={60}
                defaultValue={draft.category}
                placeholder="T-shirts"
              />
            </label>
            <datalist id="categories">
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </datalist>
            <label>
              Description
              <textarea
                name="description"
                maxLength={5000}
                defaultValue={draft.description}
                placeholder="Fit, materials, care instructions…"
              />
            </label>
            <div className="pricing">
              {["price", "sale", "currency"].map((k, i) => (
                <label key={k}>
                  {["Price", "Sale price", "Currency"][i]}
                  <input
                    required={i !== 1}
                    name={k}
                    type={i === 2 ? "text" : "number"}
                    pattern={i === 2 ? "[A-Za-z]{3}" : undefined}
                    min="0.01"
                    step="0.01"
                    defaultValue={
                      [draft.price || "", draft.sale || "", draft.currency][i]
                    }
                  />
                </label>
              ))}
            </div>
            <h3>Product photos</h3>
            <small>
              Public by direct link, including draft photos. Up to 8 files, 5 MB
              each. The first is your cover.
            </small>
            <div className="fieldRow">
              {draft.images.map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() =>
                    edit({
                      ...draft,
                      images: draft.images.filter((y) => x !== y),
                    })
                  }
                >
                  <img src={image(x)} width="50" alt="Product" /> Remove
                </button>
              ))}
            </div>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              aria-label="Product photos"
              onChange={(e) => pick(Array.from(e.target.files || []))}
            />
            <h3>Variants & stock</h3>
            <small>
              Use one SKU per option. Leave size and colour blank for a simple
              product.
            </small>
            {draft.variants.map((v, i) => (
              <div key={i} className="variants">
                <label>
                  SKU
                  <input
                    value={v.sku}
                    pattern="[A-Za-z0-9_.\-]{1,60}"
                    required
                    onChange={(e) => modify(i, { sku: e.target.value })}
                  />
                </label>
                <label>
                  Size
                  <input
                    maxLength={40}
                    value={v.size}
                    onChange={(e) => modify(i, { size: e.target.value })}
                  />
                </label>
                <label>
                  Colour
                  <input
                    maxLength={40}
                    value={v.color}
                    onChange={(e) => modify(i, { color: e.target.value })}
                  />
                </label>
                <label>
                  Stock
                  <input
                    type="number"
                    min="0"
                    max="99999999"
                    required={!v.untracked}
                    placeholder="Set quantity"
                    value={v.untracked || Number.isNaN(v.stock) ? "" : v.stock}
                    onChange={(e) =>
                      modify(i, {
                        stock: e.target.valueAsNumber,
                        untracked: false,
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  disabled={draft.variants.length === 1}
                  onClick={() =>
                    edit({
                      ...draft,
                      variants: draft.variants.filter((_, j) => j !== i),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={draft.variants.length >= 100}
              onClick={() =>
                edit({ ...draft, variants: [...draft.variants, variant] })
              }
            >
              ＋ Add variant
            </button>
            <label>
              <input
                type="checkbox"
                name="featured"
                defaultChecked={draft.featured}
              />{" "}
              Featured
            </label>
            <label>
              <input
                type="checkbox"
                name="published"
                defaultChecked={draft.published}
              />{" "}
              Published
            </label>
            <div>
              <button className="primary" disabled={busy}>
                Save product
              </button>
              <button type="button" disabled={busy} onClick={() => nav(page)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : page === "Connect" ? (
        <section>
          <h2>Connect your frontend</h2>
          <p>
            Published products are available to any website. Use this catalog
            URL in your frontend. No secret key is needed.
          </p>
          <a target="_blank" rel="noopener" href={url}>
            View storefront ↗
          </a>{" "}
          ·{" "}
          <a target="_blank" rel="noopener" href={endpoint}>
            Open catalog JSON ↗
          </a>
          <code>
            {'import {createClient} from "' +
              location.origin +
              '/gobase.js";\nconst site = createClient("' +
              site.id +
              '");\nconst products = await site.products();\n// On an order click call site.openOrder(product.id, selectedSku).'}
          </code>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(endpoint);
                say("Catalog URL copied.");
              } catch {
                say(endpoint);
              }
            }}
          >
            Copy catalog URL
          </button>
          <p>
            To embed the storefront in a site that supports HTML, paste this
            snippet.
          </p>
          <code>
            {'<iframe src="' +
              url +
              '" title="Shop" width="100%" height="850" style="border:0"></iframe>'}
          </code>
          <p>
            Orders use manual confirmation and offline payments. No card details
            are collected.
          </p>
        </section>
      ) : (
        <section>
          <div className="siteTop">
            <h2>{page}</h2>
            {page === "Products" && (
              <button
                className="primary"
                onClick={() => {
                  edit(blank);
                  say("");
                }}
              >
                <Plus />
                Add product
              </button>
            )}
          </div>
          <div className="fieldRow">
            <input
              placeholder={"Search " + page.toLowerCase()}
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            {["Products", "Inventory"].includes(page) && (
              <select
                aria-label="Filter category"
                value={category}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
          </div>
          {page === "Products" ? (
            <>
              <p>
                {products.filter((p) => p.published).length} published ·{" "}
                {products.filter((p) => !p.published).length} drafts{" "}
                {prod && (
                  <a href={url} target="_blank" rel="noopener">
                    {" "}
                    · View storefront ↗
                  </a>
                )}
              </p>
              {!shown.length && (
                <p>
                  {products.length
                    ? "No matching products."
                    : "Add your first product to build your catalog."}
                </p>
              )}
              {shown.map((p) => (
                <div className="itemLine" key={p.id}>
                  {p.images.length ? (
                    <img
                      className="thumb"
                      src={image(p.images[0])}
                      alt={p.title}
                    />
                  ) : (
                    <ImageIcon />
                  )}
                  <div>
                    <strong>{p.title}</strong>
                    <small>
                      {p.category} · {p.published ? "Published" : "Draft"} ·{" "}
                      {p.variants.some((v) => v.untracked)
                        ? "Available · Set stock"
                        : p.variants.reduce((a, v) => a + v.stock, 0) +
                          " in stock"}
                    </small>
                  </div>
                  <b>{money(p.sale ?? p.price, p.currency)}</b>
                  <button
                    onClick={() => {
                      say("");
                      edit(p);
                    }}
                  >
                    Edit
                  </button>
                  <button disabled={busy} onClick={() => remove(p)}>
                    Delete
                  </button>
                </div>
              ))}
            </>
          ) : page === "Inventory" ? (
            <>
              <p>
                {stock.reduce((a, v) => a + v.stock, 0)} counted units ·{" "}
                {stock.filter((v) => v.untracked).length} untracked ·{" "}
                {stock.filter((v) => !v.untracked && v.stock <= 5).length}{" "}
                variants with 5 or fewer remaining
              </p>
              {shown.map((p) =>
                p.variants.map((v) => (
                  <div className="itemLine" key={p.id + v.sku}>
                    <div>
                      <strong>{p.title}</strong>
                      <small>
                        {[v.sku, v.size, v.color].filter(Boolean).join(" · ")}
                      </small>
                    </div>
                    <b>
                      {v.untracked
                        ? "Available · Set stock"
                        : v.stock + " left"}
                    </b>
                    <button onClick={() => edit(p)}>Edit stock</button>
                  </div>
                )),
              )}
            </>
          ) : page === "Orders" ? (
            <>
              <p>
                Confirm to deduct stock. Cancelling a confirmed order restores
                it. Record payments and refunds separately with your payment
                provider.
              </p>
              {!visible.length && <p>No orders found.</p>}
              {visible.map((o) => (
                <div className="order" key={o.id}>
                  <small>
                    #{o.id.slice(0, 8)} · {new Date(o.created).toLocaleString()}
                  </small>
                  <h3>
                    {o.quantity} × {o.title} · {money(o.total, o.currency)}
                  </h3>
                  <p>
                    {o.sku} · {o.selection} · {o.status} ·{" "}
                    {o.paid ? "Paid" : "Unpaid"}
                  </p>
                  <p>
                    {o.customer} · {o.email}
                    <br />
                    {o.delivery}
                  </p>
                  {actions[o.status].map((s) => (
                    <button
                      key={s}
                      disabled={busy}
                      onClick={() => change(o, { status: s })}
                    >
                      {
                        (
                          {
                            Confirmed: "Confirm order",
                            Shipped: "Mark shipped",
                            Completed: "Complete order",
                            Cancelled: "Cancel order",
                          } as Record<string, string>
                        )[s]
                      }
                    </button>
                  ))}
                  {o.status !== "Cancelled" && (
                    <button
                      disabled={busy}
                      onClick={() => change(o, { paid: !o.paid })}
                    >
                      {o.paid ? "Mark unpaid" : "Mark paid"}
                    </button>
                  )}
                </div>
              ))}
            </>
          ) : (
            <>
              <p>Contacts from order requests · {customers.length}</p>
              {customers.map((email) => (
                <div key={email} className="itemLine">
                  <div>
                    <strong>
                      {visible.find((o) => o.email === email)?.customer}
                    </strong>
                    <small>{email}</small>
                  </div>
                  <button
                    onClick={() => {
                      nav("Orders");
                      find(email);
                    }}
                  >
                    View orders
                  </button>
                </div>
              ))}
            </>
          )}
        </section>
      )}
    </div>
  );
}
