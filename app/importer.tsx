import { migrated } from "./product-image";
import { useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseCatalog, preview, csv, Row } from "./catalog-file";
import type { SetupSite } from "./setup";
type Batch = {
  id: string;
  source: string;
  created: string;
  manifest: Record<string, string>;
  rolled_back: string | null;
};
function download(data: string, ext: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], {
      type: ext === "csv" ? "text/csv;charset=utf-8" : "application/json",
    }),
  );
  a.download = "products." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export default function Importer({
  api,
  env,
  site,
  products,
  reload,
  lock,
  draftOnly = false,
}: {
  api: SupabaseClient;
  env: string;
  site: SetupSite;
  products: Record<string, any>[];
  reload: () => Promise<void>;
  lock: (b: boolean) => void;
  draftOnly?: boolean;
}) {
  const [raw, rows] = useState<Record<string, any>[]>([]),
    [name, label] = useState(""),
    [history, set] = useState<Batch[]>([]),
    [message, say] = useState(""),
    [publish, live] = useState(false),
    [currency, change] = useState("NGN"),
    [busy, wait] = useState(false),
    [skip, ignore] = useState(false),
    [progress, update] = useState("");
  const storage = api.storage.from("catalog");
  const review = useMemo(
    () => preview(raw, products, site.domain, currency),
    [raw, products, site.domain, currency],
  );
  const valid = review.flatMap((r) => (r.item ? [r.item] : []));
  async function historyList() {
    const r = await api
      .from("catalog_imports")
      .select("*")
      .eq("site", site.id)
      .eq("env", env)
      .order("created", { ascending: false });
    if (r.error) throw r.error;
    set(r.data);
  }
  useEffect(() => {
    historyList().catch((e) => say(e.message));
  }, [site.id, env]);
  async function job(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    wait(true);
    say("");
    try {
      await fn();
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
      lock(false);
      update("");
    }
  }
  function read(text: string, file: string) {
    rows([]);
    label(file);
    live(false);
    ignore(false);
    rows(parseCatalog(text, file));
  }
  async function detect() {
    rows([]);
    for (const path of ["products.json", "products.js", "products.csv"]) {
      try {
        const r = await fetch("https://" + site.domain + "/" + path, {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(6000),
        });
        if (r.ok) {
          read(await r.text(), path);
          return;
        }
      } catch {}
    }
    throw Error(
      "No readable catalog found. If your site blocks cross-origin requests, download the product file and select it here.",
    );
  }
  async function commit() {
    if (
      !confirm(
        "Add " +
          valid.length +
          " products to " +
          env +
          "? Existing products will be kept.",
      )
    )
      return;
    const uploaded: string[] = [],
      missing: string[] = [],
      items: Row[] = [];
    let submitted = false;
    try {
      for (const product of valid) {
        update("Preparing " + (items.length + 1) + " of " + valid.length);
        const images: string[] = [];
        for (const url of product.images) {
          let blob: Blob;
          try {
            const res = await fetch(url, {
              credentials: "omit",
              referrerPolicy: "no-referrer",
              signal: AbortSignal.timeout(12000),
            });
            if (!res.ok) throw Error();
            blob = await res.blob();
            if (
              !["image/jpeg", "image/png", "image/webp"].includes(blob.type) ||
              blob.size > 5242880
            )
              throw Error();
          } catch {
            if (!skip)
              throw Error(
                "Cannot copy photo for " +
                  product.title +
                  ". Check the URL, format, size and cross-origin access.",
              );
            missing.push(product.title);
            continue;
          }
          const path = site.id + "/" + crypto.randomUUID();
          const r = await storage.upload(path, blob, {
            contentType: blob.type,
          });
          if (r.error) throw r.error;
          images.push(path);
          uploaded.push(path);
        }
        items.push({
          ...product,
          images,
          published: !draftOnly && publish && product.published,
        });
      }
      update("Saving catalog…");
      submitted = true;
      const r = await api.rpc("import_catalog", {
        shop: site.id,
        stage: env,
        label: name.slice(0, 200),
        items,
      });
      if (r.error) {
        if (r.error.code && r.error.code.length === 5) submitted = false;
        throw r.error;
      }
      rows([]);
      say(
        "Imported " +
          items.length +
          " products." +
          (missing.length ? " Missing photos: " + missing.join(", ") : ""),
      );
      await historyList();
      await reload();
    } catch (e) {
      if (!submitted && uploaded.length) await storage.remove(uploaded);
      throw e;
    }
  }
  async function undo(batch: Batch) {
    if (
      !confirm(
        "Undo this batch? Only unchanged products without orders will be deleted. Edited or ordered products and uploaded photos will remain.",
      )
    )
      return;
    const r = await api.rpc("undo_import", { batch: batch.id });
    if (r.error) throw r.error;
    say("Removed " + r.data + " unchanged products.");
    await historyList();
    await reload();
  }
  function backup(ext: string) {
    const list = products.map((p) => ({
      source_id: p.source_id || p.id,
      title: p.title,
      category: p.category,
      description: p.description,
      price: p.price,
      currency: p.currency,
      sale: p.sale,
      variants: p.variants,
      featured: p.featured,
      published: p.published,
      images: p.images.map(
        (x: string) => migrated(x) ?? storage.getPublicUrl(x).data.publicUrl,
      ),
    }));
    download(ext === "csv" ? csv(list) : JSON.stringify(list, null, 2), ext);
  }
  return (
    <section className="imports">
      <h2>Product migration</h2>
      <p>
        {site.name} · {env} · {products.length} existing products
      </p>
      <fieldset disabled={busy}>
        <button disabled={!products.length} onClick={() => backup("csv")}>
          Export CSV
        </button>
        <button disabled={!products.length} onClick={() => backup("json")}>
          Export JSON
        </button>
        <small>
          Backups include photo links. Save copies of the images before deleting
          products.
        </small>
        <h3>Find your catalog</h3>
        <button onClick={() => job(detect)}>Scan {site.domain}</button>
        <p>
          Checks public products.json, products.js and products.csv files. You
          can also select a file directly. JavaScript data files are parsed as
          data only.
        </p>
        <input
          aria-label="Catalog file"
          type="file"
          accept=".csv,.json,.js"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) job(async () => read(await f.text(), f.name));
          }}
        />
        <button
          onClick={() =>
            download(
              "name,category,description,price,sale,currency,sku,size,color,stock,image,featured,published\r\n",
              "csv",
            )
          }
        >
          CSV template
        </button>
        <small>
          Required fields are name and price. One row per product, up to 500.
          Variants can be supplied as a JSON array. Photos must be accessible
          over HTTPS, up to 5 MB each.
        </small>
        {raw.length > 0 && (
          <>
            <h3>
              {name} · {valid.length} ready · {raw.length - valid.length}{" "}
              skipped
            </h3>
            <label>
              Default currency
              <input
                value={currency}
                maxLength={3}
                onChange={(e) => change(e.target.value.toUpperCase())}
              />
            </label>
            <div className="importRows">
              {review.map(({ title, item, issue }, i) => (
                <div key={i}>
                  <strong>{title}</strong>
                  <small>
                    {item
                      ? item.currency +
                        " " +
                        item.price +
                        " · " +
                        item.images.length +
                        " photos · " +
                        (item.variants.some((v) => v.untracked)
                          ? "Available, quantity unknown"
                          : item.variants.reduce((n, v) => n + v.stock, 0) +
                            " units") +
                        " · " +
                        (!draftOnly && publish && item.published
                          ? "Published"
                          : "Draft")
                      : issue}
                  </small>
                </div>
              ))}
            </div>
            <p>
              Duplicate names, source IDs and SKUs are skipped. Available
              products without counts require a stock count before confirming
              orders. Missing availability defaults to sold out.
            </p>
            <label>
              <input
                type="checkbox"
                checked={skip}
                onChange={(e) => ignore(e.target.checked)}
              />{" "}
              Continue if a photo cannot be downloaded
            </label>
            {draftOnly ? (
              <p>
                Guided imports save every product as a draft. Review products
                before publishing them.
              </p>
            ) : (
              <label>
                <input
                  type="checkbox"
                  checked={publish}
                  onChange={(e) => live(e.target.checked)}
                />
                Publish imported products unless marked as drafts
              </label>
            )}
            <button
              className="primary"
              disabled={!valid.length}
              onClick={() => job(commit)}
            >
              Import {valid.length} products
            </button>
            <button onClick={() => rows([])}>Cancel</button>
          </>
        )}
      </fieldset>
      <p aria-live="polite">{progress || message}</p>
      <h3>Import history</h3>
      {!history.length && <small>No batches in this environment.</small>}
      {history.map((b) => (
        <div className="itemLine" key={b.id}>
          <div>
            <strong>{b.source}</strong>
            <small>
              {new Date(b.created).toLocaleString()} ·{" "}
              {Object.keys(b.manifest).length} products
            </small>
          </div>
          {b.rolled_back ? (
            "Undone"
          ) : (
            <button disabled={busy} onClick={() => job(() => undo(b))}>
              Undo import
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
