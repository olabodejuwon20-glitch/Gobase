import Papa from "papaparse";
import JSON5 from "json5";
type Raw = Record<string, any>;
export type Row = {
  source_id: string;
  title: string;
  description: string;
  category: string;
  currency: string;
  price: number;
  sale: number | null;
  featured: boolean;
  published: boolean;
  variants: {
    sku: string;
    size: string;
    color: string;
    stock: number;
    untracked: boolean;
  }[];
  images: string[];
};
export function parseCatalog(text: string, filename: string) {
  if (text.length > 5000000) throw Error("Maximum file size is 5 MB.");
  const src = text.replace(/^\uFEFF/, "").trim();
  let list: Raw[];
  if (/\.csv$/i.test(filename)) {
    const result = Papa.parse<Raw>(src, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (k) => k.trim().toLowerCase(),
    });
    if (result.errors.length) throw Error(result.errors[0].message);
    list = result.data;
  } else {
    const data = JSON5.parse(
      src
        .replace(
          /^(?:\/\*[\s\S]*?\*\/\s*)?(?:const|let|var)\s+PRODUCTS\s*=\s*/,
          "",
        )
        .replace(/;$/, ""),
    );
    list = Array.isArray(data) ? data : data.products;
  }
  if (!Array.isArray(list) || !list.length || list.length > 500)
    throw Error("Choose a catalog with 1–500 products.");
  return list;
}
function bool(value: unknown, defaultValue = false) {
  if (value == null || value === "") return defaultValue;
  if (/^(yes|true|1)$/i.test(String(value))) return true;
  if (/^(no|false|0)$/i.test(String(value))) return false;
  throw Error("Use yes/no for availability, featured and published.");
}
function price(x: unknown) {
  const val = String(x).trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(val) || Number(val) <= 0)
    throw Error("Invalid price");
  return Number(val);
}
export function preview(
  list: Raw[],
  existing: Raw[],
  domain: string,
  currency: string,
) {
  const key = (s: string) => s.trim().toLowerCase();
  const titles = new Set(existing.map((p) => key(p.title)));
  const ids = new Set(
    existing.map((p) => key(p.source_id || "")).filter(Boolean),
  );
  const skus = new Set(
    existing.flatMap((p) => p.variants.map((v: Raw) => key(v.sku))),
  );
  return list.map((r, i) => {
    const title = String(r?.name || r?.title || "").trim();
    try {
      const id = String(r.source_id || r.id || "").trim();
      if (!title || title.length > 120 || id.length > 160)
        throw Error("Check product name or ID");
      if (titles.has(key(title)) || ids.has(key(id)))
        throw Error("Duplicate name or source ID");
      const raw =
        typeof r.variants === "string" && r.variants
          ? JSON.parse(r.variants)
          : r.variants || [r];
      if (!Array.isArray(raw) || !raw.length || raw.length > 100)
        throw Error("Invalid variants");
      const variants = raw.map((v: Raw, j: number) => {
        const fallback = (id || title)
          .toUpperCase()
          .replace(/[^A-Z0-9_.-]+/g, "-")
          .slice(0, 54);
        const sku = String(
          v.sku || fallback + (raw.length > 1 ? "-" + (j + 1) : ""),
        ).trim();
        if (!/^[a-zA-Z0-9_.-]{1,60}$/.test(sku) || skus.has(key(sku)))
          throw Error("Duplicate or invalid SKU");
        const untracked = bool(
          v.untracked,
          (v.stock == null || v.stock === "") &&
            bool(v.available ?? r.available),
        );
        const stock = Number(v.stock || 0);
        if (
          !Number.isInteger(stock) ||
          stock < 0 ||
          stock > 99999999 ||
          (untracked && stock !== 0)
        )
          throw Error("Check stock");
        return {
          sku,
          size: String(v.size || ""),
          color: String(v.color || v.colour || ""),
          stock,
          untracked,
        };
      });
      if (new Set(variants.map((v) => key(v.sku))).size !== variants.length)
        throw Error("Repeated SKU");
      const paths = Array.isArray(r.images)
        ? r.images
        : String(r.images || r.image || "")
            .split("|")
            .filter(Boolean);
      if (paths.length > 8) throw Error("Maximum eight photos");
      const images = paths.map((s: string) => {
        const u = new URL(s, "https://" + domain + "/");
        if (u.protocol !== "https:" || u.username || u.password)
          throw Error("Use HTTPS photos");
        return u.href;
      });
      const item: Row = {
        source_id: id,
        title,
        category: String(r.category || "").trim(),
        description: String(r.description || ""),
        price: price(r.price),
        sale: r.sale == null || r.sale === "" ? null : price(r.sale),
        currency: String(r.currency || currency)
          .trim()
          .toUpperCase(),
        featured: bool(r.featured),
        published: bool(r.published, true),
        images,
        variants,
      };
      if (
        !/^[A-Z]{3}$/.test(item.currency) ||
        item.category.length > 60 ||
        item.description.length > 5000 ||
        (item.sale !== null && item.sale >= item.price)
      )
        throw Error("Check currency, lengths and sale price");
      titles.add(key(title));
      if (id) ids.add(key(id));
      variants.forEach((v) => skus.add(key(v.sku)));
      return { title, item, issue: "" };
    } catch (e: any) {
      return { title: title || "Row " + (i + 1), item: null, issue: e.message };
    }
  });
}
export function csv(rows: Row[]) {
  return Papa.unparse(
    rows.map((p) => ({
      ...p,
      images: p.images.join("|"),
      variants: JSON.stringify(p.variants),
    })),
    { escapeFormulae: true },
  );
}
