import { useState } from "react";
import {
  ShoppingBag,
  Newspaper,
  Building2,
  Palette,
  GraduationCap,
  CalendarDays,
  Boxes,
  SlidersHorizontal,
  Check,
  ArrowRight,
} from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
export type SetupSite = {
  id: string;
  name: string;
  platform: string;
  domain: string;
  purpose?: string;
  client?: string;
  public_content?: boolean;
  modules?: string[];
};
const features: Record<string, string> = {
  store: "Store",
  collection: "Collections",
  entry: "Content",
  media: "Media",
  form: "Forms",
  key: "API keys",
};
const common = ["entry", "media", "form", "key"];
const presets: [string, typeof ShoppingBag, string[]][] = [
  ["E-commerce", ShoppingBag, ["store", ...common]],
  ["Blog", Newspaper, common],
  ["Business", Building2, common],
  ["Portfolio", Palette, ["collection", ...common]],
  ["Education", GraduationCap, ["collection", ...common]],
  ["Booking", CalendarDays, ["collection", "form", "entry", "key"]],
  ["SaaS", Boxes, ["collection", "form", "key"]],
  ["Custom", SlidersHorizontal, ["collection", ...common]],
];
export default function Setup({
  api,
  workspace,
  existing,
  managed = false,
  wordpress = false,
  done,
}: {
  api: SupabaseClient;
  workspace?: string;
  existing?: SetupSite;
  managed?: boolean;
  wordpress?: boolean;
  done: (id: string) => Promise<void>;
}) {
  const [step, next] = useState(1),
    [name, setName] = useState(existing?.name || ""),
    [client, setClient] = useState(existing?.client || ""),
    [domain, setDomain] = useState(existing?.domain || ""),
    [platform, setPlatform] = useState(
      existing?.platform || (wordpress ? "WordPress" : "GoBase"),
    ),
    [purpose, type] = useState(existing?.purpose || "Custom"),
    [modules, enable] = useState(existing?.modules || presets[7][2]),
    [error, say] = useState(""),
    [busy, wait] = useState(false);
  const custom = !presets.slice(0, 7).some(([p]) => p === purpose);
  async function submit() {
    say("");
    let host = domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, "");
    if (step === 1) {
      if (
        !name.trim() ||
        host.length > 253 ||
        !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)
      )
        return say("Enter a website name and domain without a page path.");
      if (
        platform === "Shopify" &&
        !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/.test(host)
      ) {
        return say(
          "Enter the permanent myshopify.com hostname for this store.",
        );
      }
      setDomain(host);
      next(2);
      return;
    }
    if (step === 2) {
      next(3);
      return;
    }
    if (!modules.length) return say("Choose at least one module.");
    wait(true);
    try {
      const values = {
        client: client.trim(),
        name: name.trim(),
        domain: host,
        purpose: purpose.trim() || "Custom",
        modules,
      };
      const r = await (
        existing
          ? api.from("sites").update(values).eq("id", existing.id)
          : api.from("sites").insert({ ...values, workspace, platform })
      )
        .select("id")
        .single();
      if (r.error) throw r.error;
      await done(r.data.id);
    } catch (e: any) {
      say(
        e.code === "23505"
          ? "This domain is already registered in this workspace."
          : e.message,
      );
    } finally {
      wait(false);
    }
  }
  return (
    <form
      className="setup"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="rail">
        {["Website", "Type", "Modules"].map((s, i) => (
          <span key={s} className={step > i ? "on" : ""}>
            {i + 1} · {s}
          </span>
        ))}
      </div>
      {step === 1 ? (
        <>
          <h3>Tell us about your website</h3>
          <label>
            Name
            <input
              required
              maxLength={64}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Harbor Studio"
            />
          </label>
          {(managed || existing) && (
            <label>
              Client or brand
              <input
                maxLength={80}
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="Optional"
              />
            </label>
          )}
          <label>
            Domain
            <input
              required
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="yourstore.com"
            />
          </label>
          <label>
            Platform
            <select
              disabled={!!existing}
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
            >
              <option value="GoBase">GoBase · Any custom frontend</option>
              <option>WordPress</option>
              <option>Shopify</option>
            </select>
          </label>
          <small>
            Keep your current hosting and design. Connect your frontend after
            setup.
          </small>
        </>
      ) : step === 2 ? (
        <>
          <h3>What kind of website is it?</h3>
          <small>Choose a starting point. Customize the modules next.</small>
          <div className="picks">
            {presets.map(([p, Icon, list]) => (
              <button
                type="button"
                key={p}
                aria-pressed={p === "Custom" ? custom : p === purpose}
                onClick={() => {
                  type(p);
                  enable(list);
                }}
              >
                <Icon />
                {p}
              </button>
            ))}
          </div>
          {custom && (
            <label>
              Other website type
              <input
                maxLength={60}
                placeholder="Directory, community, restaurant…"
                value={purpose === "Custom" ? "" : purpose}
                onChange={(e) => type(e.target.value)}
              />
            </label>
          )}
          {["Booking", "Education", "SaaS"].includes(purpose) && (
            <small>
              Includes tools for data and forms. Scheduling, courses and
              subscriptions require your frontend logic.
            </small>
          )}
        </>
      ) : (
        <>
          <h3>
            {name} · {purpose || "Custom"}
          </h3>
          <small>
            Choose your dashboard tools. You can change these later in Setup.
          </small>
          <div className="picks">
            {Object.entries(features).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={modules.includes(k)}
                onClick={() =>
                  enable(
                    modules.includes(k)
                      ? modules.filter((m) => m !== k)
                      : [...modules, k],
                  )
                }
              >
                {modules.includes(k) ? <Check /> : <span>＋</span>}
                {label}
              </button>
            ))}
          </div>
          {modules.includes("store") && (
            <small>
              Store includes products, inventory, orders, customers and a public
              catalog.
            </small>
          )}
          {existing && (
            <small>
              Hiding modules keeps their data and existing links active. Turning
              off Store also closes the catalog and ordering. Re-enable it to
              manage existing orders.
            </small>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="stepActions">
        {step > 1 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              say("");
              next(step - 1);
            }}
          >
            Back
          </button>
        )}
        <button className="primary" disabled={busy} type="submit">
          {step < 3 ? "Continue" : existing ? "Save setup" : "Add website"}
          <ArrowRight />
        </button>
      </div>
    </form>
  );
}
