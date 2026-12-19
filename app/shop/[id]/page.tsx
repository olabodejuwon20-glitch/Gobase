"use client";
import { use, useState, useEffect } from "react";
import { ShoppingBag } from "lucide-react";
type Variant = { sku: string; size: string; color: string; available: boolean };
type Product = {
  id: string;
  title: string;
  category: string;
  description: string;
  images: string[];
  price: number;
  sale: number | null;
  currency: string;
  variants: Variant[];
};
export default function Shop({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params),
    [title, name] = useState(""),
    [items, list] = useState<Product[]>([]),
    [item, select] = useState<Product>(),
    [message, say] = useState("Loading catalog…"),
    [busy, wait] = useState(false),
    [category, filter] = useState(""),
    [photo, view] = useState(0),
    [qty, count] = useState(1),
    [receipt, done] = useState("");
  useEffect(() => {
    fetch("/api/catalog/" + id, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        list(data.products);
        name(data.name);
        say(data.products.length ? "" : "No products available yet.");
        const product = new URLSearchParams(location.search).get("product");
        if (product)
          select(data.products.find((p: Product) => p.id === product));
      })
      .catch(() => say("Store unavailable."));
  }, [id]);
  const money = (p: Product, n: number) =>
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: p.currency,
    }).format(n);
  function open(p?: Product) {
    view(0);
    count(1);
    select(p);
    say("");
    done("");
    history.replaceState(
      null,
      "",
      location.pathname + (p ? "?product=" + p.id : ""),
    );
    window.scrollTo(0, 0);
  }
  return (
    <main className="studio storefront">
      <div className="siteTop">
        <h1>{title}</h1>
        <ShoppingBag />
      </div>
      {item && <button onClick={() => open()}>← All products</button>}
      {receipt ? (
        <section>
          <h2>Order requested</h2>
          <p>Reference #{receipt.slice(0, 8)}</p>
          <p>
            The store will confirm availability and payment by email. No payment
            was taken.
          </p>
        </section>
      ) : item ? (
        <section className="detail">
          <div>
            {item.images.length > 0 && (
              <img src={item.images[photo]} alt={item.title} />
            )}
            <div>
              {item.images.map((src, i) => (
                <button
                  key={src}
                  aria-label={"Photo " + (i + 1)}
                  onClick={() => view(i)}
                >
                  <img className="thumb" src={src} alt="" />
                </button>
              ))}
            </div>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const f = new FormData(e.currentTarget);
              wait(true);
              say("");
              try {
                const response = await fetch("/api/orders/" + id, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    item: item.id,
                    code: f.get("sku"),
                    qty,
                    buyer: f.get("buyer"),
                    contact: f.get("email"),
                    address: f.get("address"),
                  }),
                });
                if (!response.ok) throw Error();
                done((await response.json()).receipt);
              } catch {
                say(
                  "Could not request this order. Check the quantity and contact details, or refresh for updated availability.",
                );
              } finally {
                wait(false);
              }
            }}
          >
            <small>{item.category}</small>
            <h2>{item.title}</h2>
            <article>{item.description}</article>
            <label>
              Option
              <select
                name="sku"
                required
                defaultValue={item.variants.find((v) => v.available)?.sku}
              >
                {item.variants.map((v) => (
                  <option key={v.sku} value={v.sku} disabled={!v.available}>
                    {[v.size, v.color, v.sku, !v.available ? "Sold out" : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity
              <input
                type="number"
                min="1"
                max="999"
                required
                value={qty || ""}
                onChange={(e) => count(Number(e.target.value))}
              />
            </label>
            <label>
              Your name
              <input name="buyer" maxLength={100} required />
            </label>
            <label>
              Email
              <input type="email" name="email" maxLength={254} required />
            </label>
            <label>
              Delivery address or pickup instructions
              <input name="address" maxLength={500} required />
            </label>
            <b>Subtotal · {money(item, (item.sale ?? item.price) * qty)}</b>
            <small>
              Delivery and payment are arranged with the store after
              confirmation. Never enter payment details here.
            </small>
            <button
              className="primary"
              disabled={busy || !item.variants.some((v) => v.available)}
            >
              Request order
            </button>
            {message && <p role="alert">{message}</p>}
          </form>
        </section>
      ) : (
        <>
          {message && <p>{message}</p>}
          <select
            value={category}
            aria-label="Category"
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All categories</option>
            {Array.from(
              new Set(items.map((p) => p.category).filter(Boolean)),
            ).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <div className="rack">
            {items
              .filter((p) => !category || p.category === category)
              .map((p) => (
                <button key={p.id} onClick={() => open(p)}>
                  {p.images.length ? (
                    <img src={p.images[0]} alt="" />
                  ) : (
                    <ShoppingBag />
                  )}
                  <small>{p.category}</small>
                  <h2>{p.title}</h2>
                  <span>
                    {p.sale && <del>{money(p, p.price)}</del>}{" "}
                    {money(p, p.sale ?? p.price)}
                  </span>
                  {!p.variants.some((v) => v.available) && <b>Sold out</b>}
                </button>
              ))}
          </div>
        </>
      )}
    </main>
  );
}
