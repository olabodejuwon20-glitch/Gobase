import { useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

const defaults = {
  owner_enabled: false,
  owner_email: "",
  customer_enabled: false,
};

export default function StoreEmailSettings({
  api,
  site,
}: {
  api: SupabaseClient;
  site: string;
}) {
  const [configured, setConfigured] = useState<boolean>();
  const [settings, set] = useState(defaults);
  const [exists, setExists] = useState(false);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, say] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/order-email-status", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (active && data) setConfigured(data.configured);
      })
      .catch(() => {});

    api
      .from("store_email_settings")
      .select("owner_enabled,owner_email,customer_enabled")
      .eq("site", site)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          say("Could not load email settings.");
          return;
        }
        set(data ?? defaults);
        setExists(!!data);
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [api, site]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    say("");
    try {
      const values = { ...settings, owner_email: settings.owner_email.trim() };
      const query = api.from("store_email_settings");
      const { error } = await (
        exists
          ? query.update(values).eq("site", site)
          : query.insert({ site, ...values })
      )
        .select("site")
        .single();
      if (error) throw error;
      set(values);
      setExists(true);
      say("Email settings saved.");
    } catch {
      say("Could not save email settings. Check the address and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h3>Order emails</h3>
      <p>
        Send emails for new order requests. GoBase uses the platform’s verified
        email sender and displays your store name in each message.
      </p>
      {configured === false && (
        <p role="status">Delivery is pending a verified sender in GoBase.</p>
      )}
      <form onSubmit={save}>
        <fieldset disabled={!ready || saving}>
          <legend>Notifications</legend>
          <label>
            <input
              type="checkbox"
              checked={settings.owner_enabled}
              onChange={(e) =>
                set({ ...settings, owner_enabled: e.target.checked })
              }
            />
            Email the store team when an order is placed
          </label>
          <label>
            Recipient email
            <input
              type="email"
              maxLength={254}
              required={settings.owner_enabled}
              value={settings.owner_email}
              onChange={(e) =>
                set({ ...settings, owner_email: e.target.value })
              }
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={settings.customer_enabled}
              onChange={(e) =>
                set({ ...settings, customer_enabled: e.target.checked })
              }
            />
            Email customers a receipt for their order request
          </label>
          <button type="submit" className="primary">
            Save email settings
          </button>
        </fieldset>
      </form>
      <p role="status">
        {message || (!ready ? "Loading email settings…" : "")}
      </p>
    </section>
  );
}
