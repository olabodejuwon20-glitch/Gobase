import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

async function allRows<T>(
  page: (offset: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const results: T[] = [];
  while (true) {
    const { data, error } = await page(results.length);
    if (error || !data) throw Error("Could not load account data.");
    if (!data.length) return results;
    results.push(...data);
  }
}

export function Privacy({ api }: { api: SupabaseClient }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const [pending, setPending] = useState("");
  const [confirmation, confirm] = useState("");
  const [sites, setSites] = useState<{ id: string; domain: string }[]>([]);
  const [shop, select] = useState("");
  const [stage, setStage] = useState("Production");
  const [days, setDays] = useState(90);
  const [ids, review] = useState<string[] | null>(null);
  async function run(
    action: (account: string, email: string) => Promise<void>,
  ) {
    setBusy(true);
    say("");
    try {
      const {
        data: { user },
        error,
      } = await api.auth.getUser();
      if (error || !user) throw Error("Please sign in again.");
      await action(user.id, user.email || "");
    } catch {
      say(
        "Could not complete this action. Check your connection and account permissions, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const owned = (account: string) =>
    allRows((offset) =>
      api
        .from("workspaces")
        .select("id,name,mode")
        .eq("owner", account)
        .order("id")
        .range(offset, offset + 199),
    );
  async function load(account: string) {
    const result = await api
      .from("account_deletion_requests")
      .select("requested_at")
      .eq("account", account)
      .maybeSingle();
    if (result.error) throw result.error;
    setPending(result.data?.requested_at || "");
    const workspaces = await owned(account);
    const list = await allRows((offset) =>
      api
        .from("sites")
        .select("id,domain,workspace")
        .order("id")
        .range(offset, offset + 199),
    );
    setSites(list.filter((s) => workspaces.some((w) => w.id === s.workspace)));
    setOpen(true);
  }
  async function download(account: string, email: string) {
    const memberships = await allRows((offset) =>
      api
        .from("access")
        .select("site,role")
        .eq("member", account)
        .order("id")
        .range(offset, offset + 199),
    );
    const data = {
      account,
      email,
      workspaces: await owned(account),
      memberships,
      deletionRequestedAt: pending || null,
      exportedAt: new Date().toISOString(),
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    link.download = "gobase-account.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  async function request(account: string) {
    const table = api.from("account_deletion_requests");
    const result = pending
      ? await table.delete().eq("account", account).select().single()
      : await table.insert({ account }).select().single();
    if (result.error) throw result.error;
    confirm("");
    await load(account);
  }
  async function retention() {
    const { data, error } = await api.rpc("review_enquiries", {
      shop,
      stage,
      days,
      reviewed: ids,
    });
    if (error) throw error;
    if (ids) {
      say(data.removed + " enquiries removed.");
      review(null);
    } else review(data.ids);
  }
  if (!open)
    return (
      <>
        <button type="button" disabled={busy} onClick={() => run(load)}>
          Data and privacy
        </button>
        {message && <p role="status">{message}</p>}
      </>
    );
  return (
    <fieldset
      disabled={busy}
      style={{ minWidth: 0, display: "grid", gap: 12, padding: 16 }}
    >
      <legend>Data and privacy</legend>
      <p>
        Download your email, account ID, owned workspaces and website roles.
        Customer records and secrets are excluded.
      </p>
      <button type="button" onClick={() => run(download)}>
        Export my account
      </button>
      {sites.length > 0 && (
        <details>
          <summary>Enquiry retention</summary>
          <div
            style={{ display: "grid", gap: 10 }}
            onChange={() => {
              review(null);
              say("");
            }}
          >
            <label>
              Website
              <select value={shop} onChange={(e) => select(e.target.value)}>
                <option value="">Choose a website</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.domain}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Environment
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                {["Production", "Staging", "Development"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Older than
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              >
                {[30, 90, 180, 365].map((n) => (
                  <option key={n} value={n}>
                    {n} days
                  </option>
                ))}
              </select>
            </label>
          </div>
          {ids && (
            <p>
              {ids.length} matching enquiries in this batch (up to 500). Removal
              is permanent.
            </p>
          )}
          <button
            type="button"
            disabled={!shop || ids?.length === 0}
            onClick={() => run(retention)}
          >
            {ids
              ? "Permanently remove " + ids.length + " enquiries"
              : "Preview cleanup"}
          </button>
          {ids && (
            <button type="button" onClick={() => review(null)}>
              Cancel cleanup
            </button>
          )}
        </details>
      )}
      <details>
        <summary>Delete account</summary>
        {pending ? (
          <p>
            Deletion requested {new Date(pending).toLocaleDateString()}.
            Awaiting review.
          </p>
        ) : (
          <>
            <p>
              Deletion requires manual review. Your account stays active until
              review. Owned websites need a transfer or closure decision first.
              Shared records and audit history may remain.
            </p>
            <label>
              Type DELETE to request deletion
              <input
                value={confirmation}
                onChange={(e) => confirm(e.target.value)}
              />
            </label>
          </>
        )}
        <button
          type="button"
          disabled={!pending && confirmation !== "DELETE"}
          onClick={() => run(request)}
        >
          {pending ? "Cancel deletion request" : "Request account deletion"}
        </button>
      </details>
      {message && <p role="status">{message}</p>}
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          confirm("");
          review(null);
          say("");
        }}
      >
        Close privacy settings
      </button>
    </fieldset>
  );
}
