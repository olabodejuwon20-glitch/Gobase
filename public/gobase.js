// Browser SDK for public GoBase resources. Never put private API keys in browser code.
const base = new URL(import.meta.url).origin;
export function createClient(site) {
  if (!/^[0-9a-f-]{36}$/i.test(site)) throw new Error("Invalid website ID");
  const read = async (path, field) => {
    const response = await fetch(base + "/api/" + path + "/" + site, {
      credentials: "omit",
      cache: "no-store",
    });
    if (!response.ok)
      throw new Error(
        "GoBase " + path + " unavailable (" + response.status + ")",
      );
    return (await response.json())[field];
  };
  if (window.parent && window.parent !== window) {
    const respond = (event) => {
      if (
        event.origin === base &&
        event.source === window.parent &&
        event.data?.action === "gobase-check" &&
        event.data.site === site
      )
        event.source.postMessage(
          { action: "gobase-ready", site, nonce: event.data.nonce },
          base,
        );
    };
    window.addEventListener("message", respond);
    setTimeout(() => window.removeEventListener("message", respond), 120000);
  }
  const prefix = "#order-" + site + "-";
  let catalog = [],
    listening = false;
  function openOrder(id, sku) {
    const product = catalog.find((p) => p.id === id);
    if (product) checkout(site, product, sku);
  }
  async function products() {
    catalog = await read("catalog", "products");
    for (const p of catalog) {
      const url = new URL(location.href);
      url.hash = prefix + p.id;
      p.orderUrl = url.href;
      for (const v of p.variants)
        v.orderUrl = url.href + "?sku=" + encodeURIComponent(v.sku);
    }
    if (!listening) {
      listening = true;
      function route(hash) {
        const [id, query] = hash.slice(prefix.length).split("?");
        openOrder(id, new URLSearchParams(query).get("sku"));
      }
      document.addEventListener(
        "click",
        (event) => {
          const link = event.target.closest?.("a[href]");
          if (
            !link ||
            link.origin !== location.origin ||
            !link.hash.startsWith(prefix)
          )
            return;
          event.preventDefault();
          route(link.hash);
        },
        true,
      );
      if (location.hash.startsWith(prefix)) {
        const hash = location.hash;
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
        if (document.body) route(hash);
        else
          document.addEventListener("DOMContentLoaded", () => route(hash), {
            once: true,
          });
      }
    }
    if (
      site === "930ffb61-a144-43e0-9a5f-18aedc888368" &&
      location.origin === "https://bealuxe-ng.vercel.app" &&
      location.pathname === "/product.html"
    ) {
      import("./integrations/bea-luxe.js")
        .then(({ prefillProductEnquiry }) => prefillProductEnquiry(catalog))
        .catch(() =>
          console.warn("The product enquiry link could not be updated."),
        );
    }
    return catalog;
  }
  return Object.freeze({
    products,
    openOrder,
    form: (id) => formRequest(id),
    submitForm: (id, answers) => formRequest(id, answers),
    mountForm,
    content: () => read("content", "entries"),
    storeUrl: base + "/shop/" + site,
    formUrl: (id) => base + "/forms/" + encodeURIComponent(id),
  });
}

// Render entirely within the merchant page. Only the order request leaves it.
function checkout(site, product, sku) {
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
 dialog{color:#24251f;background:#fffdf8;border:0;border-radius:18px;padding:24px;width:min(410px,calc(100vw - 64px));max-height:85dvh;box-sizing:border-box;font:15px/1.45 system-ui;overflow:auto}
 dialog::backdrop{background:#15161199}
 h2{font:normal 28px/1.15 Georgia;margin:4px 30px 18px 0}
 label{display:block;margin:12px 0;font-size:13px;font-weight:600}
 select,input,textarea,button{width:100%;padding:10px;border:1px solid #dcdad3;border-radius:8px;background:white;color:inherit;box-sizing:border-box;font:16px system-ui;margin-top:4px}
 button{background:#252620;color:white;cursor:pointer;padding:14px}
 button:disabled{opacity:.55}
 #close{position:absolute;right:14px;top:12px;padding:4px;background:none;color:inherit;border:none;width:36px;font-size:24px}
 header{display:flex;gap:12px;align-items:center}
 img{width:64px;height:76px;object-fit:cover;border-radius:8px}
 small{display:block;color:#59584f;margin:12px 0}
 output{display:block;overflow-wrap:anywhere;margin-top:12px}
 </style><dialog aria-label="Request an order"><button id="close" aria-label="Close">×</button><h2>Request an order</h2>
 <header><img alt=""><strong></strong></header>
 <form><label>Option<select name="code" required></select></label>
 <label>Quantity<input name="qty" type="number" required min="1" max="999" value="1"></label>
 <label>Full name<input required name="buyer" maxlength="100" autocomplete="name"></label>
 <label>Email<input required name="contact" type="email" maxlength="254" autocomplete="email"></label>
 <label>Delivery address<textarea required name="address" rows="2" maxlength="500" autocomplete="street-address"></textarea></label>
 <small>No payment now. The store will confirm availability and delivery.</small>
 <button type="submit"></button></form><output role="status"></output></dialog>`;
  const el = (s) => root.querySelector(s),
    dialog = el("dialog"),
    form = el("form"),
    submit = el("button[type=submit]"),
    status = el("output"),
    options = el("select");
  el("strong").textContent = product.title;
  if (product.images[0]) el("img").src = product.images[0];
  else el("img").remove();
  for (const v of product.variants) {
    const label = [v.size, v.color].filter(Boolean).join(" / ") || v.sku;
    const option = new Option(
      label + (v.available ? "" : " · Sold out"),
      v.sku,
    );
    option.disabled = !v.available;
    options.add(option);
  }
  const choices = product.variants.filter((v) => v.available);
  if (choices.length) {
    options.value = choices.find((v) => v.sku === sku)?.sku || choices[0].sku;
    if (product.variants.length === 1 && !choices[0].color && !choices[0].size)
      options.parentElement.hidden = true;
  } else {
    form.hidden = true;
    status.textContent = "Sold out";
  }
  function total() {
    const qty = form.elements.qty;
    submit.textContent = qty.validity.valid
      ? "Request order · " +
        new Intl.NumberFormat("en", {
          style: "currency",
          currency: product.currency,
        }).format((product.sale ?? product.price) * qty.valueAsNumber)
      : "Request order";
  }
  total();
  form.oninput = total;
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    const payload = {
      ...Object.fromEntries(new FormData(form)),
      item: product.id,
      qty: form.elements.qty.valueAsNumber,
    };
    submit.disabled = true;
    status.textContent = "Sending your request…";
    try {
      const response = await fetch(base + "/api/orders/" + site, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        body: JSON.stringify(payload),
      });
      if (response.status === 400) {
        status.textContent =
          "Check availability, quantity and delivery details.";
        submit.disabled = false;
        return;
      }
      const result = await response.json();
      if (!response.ok || !result.receipt) throw Error();
      form.hidden = true;
      el("h2").textContent = "Order requested";
      status.textContent = "Thank you. Your reference is " + result.receipt;
    } catch {
      status.textContent =
        "We couldn’t verify your request. Check with the store before trying again.";
    }
  };
  el("#close").onclick = () => dialog.close();
  dialog.onclose = () => host.remove();
  document.body.append(host);
  dialog.showModal();
}

async function formRequest(id, answers) {
  const response = await fetch(base + "/api/forms/" + encodeURIComponent(id), {
    credentials: "omit",
    ...(answers === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(answers),
        }),
  });
  const data = await response.json();
  if (!response.ok) {
    const error = Error(data.error || "Form unavailable.");
    error.status = response.status;
    throw error;
  }
  return data;
}

async function mountForm(container, id) {
  const schema = await formRequest(id);
  const form = document.createElement("form");
  const title = document.createElement("h2");
  const status = document.createElement("p");
  const submit = document.createElement("button");
  title.textContent = schema.title;
  status.setAttribute("role", "status");
  status.tabIndex = -1;
  submit.textContent = "Submit";
  submit.type = "submit";
  form.append(title);
  for (const field of schema.fields) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    label.textContent = field.name;
    input.name = field.name;
    input.type = field.type;
    if (field.type === "number") input.step = "any";
    input.required = field.required;
    input.maxLength = 4000;
    label.append(input);
    form.append(label);
  }
  form.append(submit);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const answers = Object.fromEntries(new FormData(form));
    submit.disabled = true;
    status.textContent = "Sending…";
    try {
      const result = await formRequest(id, answers);
      form.remove();
      status.textContent =
        result.message || "Thanks. Your response was received.";
      status.focus();
    } catch (error) {
      submit.disabled = false;
      status.textContent =
        error.status === 429
          ? "This form received too many enquiries. Please wait a minute and try again."
          : "Could not send your response. Check your answers and try again.";
    }
  });
  container.replaceChildren(form, status);
}
