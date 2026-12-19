import { useRef, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type Product = {
  id: string;
  title: string;
  status: string;
  totalInventory: number;
};
type Order = {
  id: string;
  name: string;
  createdAt: string;
  displayFinancialStatus: string;
  displayFulfillmentStatus: string;
  note: string | null;
  totalPriceSet: { shopMoney: { amount: string; currencyCode: string } };
};
type Variant = {
  id: string;
  title: string;
  sku: string;
  inventoryItem: { id: string; tracked: boolean };
};
type Level = {
  id: string;
  location: { id: string; name: string };
  quantities: { quantity: number }[];
};
type Result<T> = {
  nodes: T[];
  pageInfo: { hasNextPage?: boolean; endCursor?: string };
};
type Shop = { name: string; scopes: string[] };
type Panel = "products" | "orders";

export default function Shopify({
  api,
  site,
  domain,
}: {
  api: SupabaseClient;
  site: string;
  domain: string;
}) {
  const token = useRef("");
  const [shop, setShop] = useState<Shop>();
  const [method, setMethod] = useState("app");
  const [panel, setPanel] = useState<Panel>("products");
  const [products, setProducts] = useState<Result<Product>>();
  const [orders, setOrders] = useState<Result<Order>>();
  const [product, selectProduct] = useState<Product>();
  const [order, selectOrder] = useState<Order>();
  const [variants, setVariants] = useState<Result<Variant>>();
  const [variant, selectVariant] = useState<Variant>();
  const [levels, setLevels] = useState<Result<Level>>();
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  const can = (scope: string) =>
    shop?.scopes.includes(scope) ||
    (scope.startsWith("read_") &&
      shop?.scopes.includes(scope.replace("read_", "write_")));

  function clear() {
    token.current = "";
    setShop(undefined);
    setProducts(undefined);
    setOrders(undefined);
    selectProduct(undefined);
    selectOrder(undefined);
    setVariants(undefined);
    selectVariant(undefined);
    setLevels(undefined);
  }

  async function request<T>(action: string, values: object = {}): Promise<T> {
    const { data } = await api.auth.getSession();
    if (!data.session) {
      clear();
      throw Error("Sign in to GoBase first.");
    }
    const response = await fetch("/api/shopify/" + site, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + data.session.access_token,
      },
      body: JSON.stringify({ action, token: token.current, ...values }),
    });
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 401) clear();
      throw Error(result.error || "The Shopify request failed.");
    }
    return result;
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await action();
    } catch (error) {
      say((error as Error).message);
    } finally {
      wait(false);
    }
  }

  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    event.currentTarget.reset();
    void run(async () => {
      const { token: access, ...connected } = await request<
        Shop & { token: string }
      >("connect", values);
      token.current = access;
      setShop(connected);
      say("Shopify verified. Choose products or orders.");
    });
  }

  function browse(next: Panel, cursor?: string) {
    void run(async () => {
      setPanel(next);
      selectOrder(undefined);
      selectProduct(undefined);
      selectVariant(undefined);
      setLevels(undefined);
      if (next === "products") {
        const result = await request<Result<Product>>(next, { cursor });
        setProducts((previous) => ({
          ...result,
          nodes: cursor ? [...previous!.nodes, ...result.nodes] : result.nodes,
        }));
      } else {
        const result = await request<Result<Order>>(next, { cursor });
        setOrders((previous) => ({
          ...result,
          nodes: cursor ? [...previous!.nodes, ...result.nodes] : result.nodes,
        }));
      }
    });
  }

  function loadVariants(entry: Product, cursor?: string) {
    void run(async () => {
      const result = await request<Result<Variant>>("variants", {
        id: entry.id,
        cursor,
      });
      selectProduct(entry);
      selectVariant(undefined);
      setLevels(undefined);
      setVariants((previous) => ({
        ...result,
        nodes: cursor ? [...previous!.nodes, ...result.nodes] : result.nodes,
      }));
    });
  }

  function stockLocations(entry: Variant, cursor?: string) {
    void run(async () => {
      const result = await request<Result<Level>>("inventory", {
        id: entry.inventoryItem.id,
        cursor,
      });
      selectVariant(entry);
      setLevels((previous) => ({
        ...result,
        nodes: cursor ? [...previous!.nodes, ...result.nodes] : result.nodes,
      }));
    });
  }

  function saveTitle(event: FormEvent<HTMLFormElement>, entry: Product) {
    event.preventDefault();
    const title = new FormData(event.currentTarget).get("title");
    void run(async () => {
      const updated = await request<Product>("rename", { id: entry.id, title });
      setProducts(
        (old) =>
          old && {
            ...old,
            nodes: old.nodes.map((value) =>
              value.id === entry.id ? updated : value,
            ),
          },
      );
      selectProduct(updated);
      say("Product title saved in Shopify.");
    });
  }

  function saveStock(
    event: FormEvent<HTMLFormElement>,
    level: Level,
    entry: Variant,
  ) {
    event.preventDefault();
    const quantity = Number(new FormData(event.currentTarget).get("quantity"));
    if (
      !confirm(
        "Set available stock at " +
          level.location.name +
          " to " +
          quantity +
          "?",
      )
    )
      return;
    void run(async () => {
      await request("stock", {
        item: entry.inventoryItem.id,
        location: level.location.id,
        quantity,
        previous: level.quantities[0].quantity,
      });
      setLevels(undefined);
      say(
        "Stock saved in Shopify. Reload stock levels to check the current quantity.",
      );
    });
  }

  function saveOrder(event: FormEvent<HTMLFormElement>, entry: Order) {
    event.preventDefault();
    const note = new FormData(event.currentTarget).get("note");
    void run(async () => {
      const updated = await request<Order>("orderNote", { id: entry.id, note });
      setOrders(
        (old) =>
          old && {
            ...old,
            nodes: old.nodes.map((value) =>
              value.id === entry.id ? updated : value,
            ),
          },
      );
      selectOrder(updated);
      say("Order note saved in Shopify.");
    });
  }

  return (
    <section>
      <h2>Shopify · {domain}</h2>
      {!shop ? (
        <form onSubmit={connect}>
          <p>
            Install a Shopify app on this store and grant the product, inventory
            and order scopes you need. Paste its credentials here for this
            session.
          </p>
          <label>
            Connection method
            <select
              value={method}
              onChange={(event) => setMethod(event.target.value)}
              disabled={busy}
            >
              <option value="app">Shopify app credentials</option>
              <option value="token">Existing Admin API token</option>
            </select>
          </label>
          {method === "app" ? (
            <>
              <label>
                Client ID
                <input
                  name="clientId"
                  autoComplete="off"
                  required
                  maxLength={256}
                />
              </label>
              <label>
                Client secret
                <input
                  type="password"
                  name="clientSecret"
                  autoComplete="off"
                  required
                  maxLength={256}
                />
              </label>
            </>
          ) : (
            <label>
              Admin API access token
              <input
                type="password"
                name="token"
                autoComplete="off"
                required
                maxLength={256}
              />
            </label>
          )}
          <button className="primary" disabled={busy}>
            Connect to Shopify
          </button>
        </form>
      ) : (
        <>
          <p>
            <strong>{shop.name}</strong> ·{" "}
            {shop.scopes.join(", ") || "No permissions granted"}
          </p>
          <div className="shopnav">
            <button
              disabled={busy || !can("read_products")}
              onClick={() => browse("products")}
            >
              Load products
            </button>
            <button
              disabled={busy || !can("read_orders")}
              onClick={() => browse("orders")}
            >
              Load orders
            </button>
            <button
              disabled={busy}
              onClick={() => {
                clear();
                say(
                  "Disconnected from GoBase. Manage or revoke the app in Shopify.",
                );
              }}
            >
              Disconnect
            </button>
          </div>
          {panel === "products" && (
            <>
              {products && !products.nodes.length && <p>No products found.</p>}
              {products?.nodes.map((entry) => (
                <div className="itemLine" key={entry.id}>
                  <span>
                    {entry.title} · {entry.status} ·{" "}
                    {entry.totalInventory ?? "—"} total inventory
                  </span>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (can("read_inventory")) loadVariants(entry);
                      else {
                        selectProduct(entry);
                        setVariants(undefined);
                        selectVariant(undefined);
                        setLevels(undefined);
                      }
                    }}
                  >
                    Manage {entry.title}
                  </button>
                </div>
              ))}
              {products?.pageInfo.hasNextPage && (
                <button
                  disabled={busy}
                  onClick={() =>
                    browse("products", products.pageInfo.endCursor)
                  }
                >
                  More products
                </button>
              )}
              {product && (
                <section>
                  <h3>{product.title}</h3>
                  {can("write_products") && (
                    <form
                      key={product.id + product.title}
                      onSubmit={(event) => saveTitle(event, product)}
                    >
                      <label>
                        Product title
                        <input
                          name="title"
                          defaultValue={product.title}
                          required
                          maxLength={255}
                        />
                      </label>
                      <button disabled={busy}>Save product title</button>
                    </form>
                  )}
                  {can("read_inventory") &&
                    variants?.nodes.map((entry) => (
                      <div className="itemLine" key={entry.id}>
                        <span>
                          {entry.title}
                          {entry.sku ? " · " + entry.sku : ""}
                        </span>
                        <button
                          disabled={busy || !entry.inventoryItem.tracked}
                          onClick={() => stockLocations(entry)}
                        >
                          Load stock for {entry.title}
                        </button>
                      </div>
                    ))}
                  {can("read_inventory") && variants?.pageInfo.hasNextPage && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        loadVariants(product, variants.pageInfo.endCursor)
                      }
                    >
                      More variants
                    </button>
                  )}
                  {variant && (
                    <>
                      <h3>Available stock · {variant.title}</h3>
                      {!levels && (
                        <button
                          disabled={busy}
                          onClick={() => stockLocations(variant)}
                        >
                          Reload stock levels
                        </button>
                      )}
                      {levels && !levels.nodes.length && (
                        <p>No stock locations found.</p>
                      )}
                      {levels?.nodes.map((level) => {
                        const quantity = level.quantities[0]?.quantity;
                        return (
                          typeof quantity === "number" && (
                            <form
                              key={level.id}
                              onSubmit={(event) =>
                                saveStock(event, level, variant)
                              }
                            >
                              <label>
                                {level.location.name}
                                <input
                                  name="quantity"
                                  type="number"
                                  min="0"
                                  max="2147483647"
                                  step="1"
                                  defaultValue={quantity}
                                  required
                                  readOnly={!can("write_inventory")}
                                />
                              </label>
                              {can("write_inventory") && (
                                <button disabled={busy}>
                                  Save stock at {level.location.name}
                                </button>
                              )}
                            </form>
                          )
                        );
                      })}
                      {levels?.pageInfo.hasNextPage && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            stockLocations(variant, levels.pageInfo.endCursor)
                          }
                        >
                          More locations
                        </button>
                      )}
                    </>
                  )}
                </section>
              )}
            </>
          )}
          {panel === "orders" && (
            <>
              {orders && !orders.nodes.length && <p>No orders found.</p>}
              {orders?.nodes.map((entry) => (
                <div className="itemLine" key={entry.id}>
                  <span>
                    {entry.name} ·{" "}
                    {new Date(entry.createdAt).toLocaleDateString()} ·{" "}
                    {entry.displayFinancialStatus} ·{" "}
                    {entry.displayFulfillmentStatus} ·{" "}
                    {entry.totalPriceSet.shopMoney.currencyCode}{" "}
                    {entry.totalPriceSet.shopMoney.amount}
                  </span>
                  <button disabled={busy} onClick={() => selectOrder(entry)}>
                    View {entry.name}
                  </button>
                </div>
              ))}
              {orders?.pageInfo.hasNextPage && (
                <button
                  disabled={busy}
                  onClick={() => browse("orders", orders.pageInfo.endCursor)}
                >
                  More orders
                </button>
              )}
              {order && (
                <form
                  key={order.id}
                  onSubmit={(event) => saveOrder(event, order)}
                >
                  <label>
                    Shopify note for {order.name}
                    <textarea
                      name="note"
                      defaultValue={order.note ?? ""}
                      maxLength={1000}
                      readOnly={!can("write_orders")}
                    />
                  </label>
                  {can("write_orders") && (
                    <button disabled={busy}>Save order note</button>
                  )}
                </form>
              )}
            </>
          )}
        </>
      )}
      <p role="status">{busy ? "Waiting for Shopify…" : message}</p>
    </section>
  );
}
