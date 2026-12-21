"use client";
import { useEffect, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import s from "./helpdesk.module.css";
type Ticket = {
  id: string;
  subject: string;
  priority: string;
  updated: string;
  status: string;
};
type Message = { text: string; at: string; by: string };
let publicClient: SupabaseClient | undefined;
export function Helpdesk({
  client,
  id,
  changed,
}: {
  client?: SupabaseClient;
  id?: string;
  changed?: () => void;
}) {
  const [current, select] = useState(id),
    [tickets, list] = useState<Ticket[]>([]),
    [thread, show] = useState<Message[]>([]),
    [staff, role] = useState(false),
    [busy, wait] = useState(true),
    [error, fail] = useState(""),
    [signed, access] = useState(false);
  const active = tickets.find((t) => t.id === current);
  async function load(cmd = "list", fields?: FormData) {
    wait(true);
    fail("");
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
        key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key) throw Error();
      const api = client ?? (publicClient ??= createClient(url, key));
      if (!(await api.auth.getSession()).data.session) {
        access(false);
        return;
      }
      access(true);
      if (cmd !== "list") {
        const { error } = await api.rpc("support_inbox", {
          cmd,
          ticket: current ?? null,
          subject_line: fields?.get("subject") ?? null,
          body: fields?.get("message") ?? null,
        });
        if (error) throw Error();
        changed?.();
      }
      const inbox = await api.rpc("support_inbox");
      if (inbox.error) throw Error();
      list(inbox.data.tickets);
      role(inbox.data.staff);
      if (current) {
        const reply = await api.rpc("support_inbox", { ticket: current });
        if (reply.error) throw Error();
        show(reply.data);
      }
      return true;
    } catch {
      fail(
        "Could not refresh this request. Check your sign-in and MFA, then refresh before resubmitting. Ticket intake may be paused or limited.",
      );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    show([]);
    void load();
  }, [current]);
  return (
    <div className={s.panel}>
      {!id && <h2>{staff ? "Support inbox" : "My requests"}</h2>}
      {error && <p role="alert">{error}</p>}
      {!signed && !busy ? (
        <a href="/#sign-in">Sign in to open a ticket</a>
      ) : (
        <>
          {current ? (
            <>
              {!id && (
                <button onClick={() => select(undefined)}>← My requests</button>
              )}
              <h3>
                {active?.subject} · {active?.status}
              </h3>
              {staff && active && (
                <button
                  disabled={busy}
                  onClick={() =>
                    load(active.priority === "High" ? "normal" : "urgent")
                  }
                >
                  {active.priority === "High"
                    ? "Set normal priority"
                    : "Mark urgent"}
                </button>
              )}
              {thread.map((msg, i) => (
                <div key={i} className={s.bubble}>
                  <strong>{msg.by}</strong> ·{" "}
                  {new Date(msg.at).toLocaleString()}
                  <p>{msg.text}</p>
                </div>
              ))}
              {active && active.status !== "Resolved" ? (
                <button disabled={busy} onClick={() => load("resolve")}>
                  Mark resolved
                </button>
              ) : (
                staff && (
                  <button disabled={busy} onClick={() => load("reopen")}>
                    Reopen ticket
                  </button>
                )
              )}
            </>
          ) : (
            tickets.map((t) => (
              <button disabled={busy} key={t.id} onClick={() => select(t.id)}>
                {t.subject} · {t.status} →
              </button>
            ))
          )}
          {(!current || (active && active.status !== "Resolved")) && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                if (await load(current ? "reply" : "new", new FormData(form)))
                  form.reset();
              }}
            >
              {!current && (
                <label>
                  Subject
                  <input name="subject" maxLength={120} required />
                </label>
              )}
              <label>
                {current ? "Reply" : "Describe your issue"}
                <textarea required maxLength={2000} rows={4} name="message" />
              </label>
              <small>
                Leave out customer data, passwords, keys and verification codes.
                Replies appear in this thread.
              </small>
              <button disabled={busy} type="submit">
                {current ? "Post reply" : "Open ticket"}
              </button>
            </form>
          )}
          <button disabled={busy} onClick={() => load()}>
            {busy ? "Updating…" : "Refresh tickets"}
          </button>
        </>
      )}
    </div>
  );
}
