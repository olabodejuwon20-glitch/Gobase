"use client";
import { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { Authenticator, needsCode } from "../mfa";
import { BrandMark } from "../brand-mark";
import {
  Activity,
  Users,
  Globe,
  Layers,
  Inbox,
  ScrollText,
  Shield,
  LayoutDashboard,
  ChartColumn,
  Sparkles,
  Plug,
  ArrowRight,
  RefreshCw,
  LogOut,
} from "lucide-react";
import s from "./console.module.css";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const api = url && key ? createClient(url, key) : null;
type Row = Record<string, string | number>;
type Snapshot = {
  at: string;
  users: number;
  workspaces: number;
  websites: number;
  pending: number;
  reviews: number;
  week: number[];
  directories: Record<string, Row[] | null>;
};
const pages = [
  "Overview",
  "Users",
  "Workspaces",
  "Websites",
  "Integrations",
  "Email delivery",
  "Privacy requests",
  "Audit log",
  "Platform report",
  "Admin AI",
];
const icons = [
  LayoutDashboard,
  Users,
  Layers,
  Globe,
  Plug,
  Inbox,
  Shield,
  ScrollText,
  ChartColumn,
  Sparkles,
];
export default function Console() {
  const [data, setData] = useState<Snapshot | null>(null),
    [state, status] = useState("Checking access…"),
    version = useRef(0),
    enrolling = useRef(false);
  async function check() {
    enrolling.current = false;
    const id = ++version.current;
    setData(null);
    status("Checking access…");
    if (!api) {
      status("Authentication unavailable");
      return;
    }
    try {
      const {
        data: { session },
      } = await api.auth.getSession();
      if (id !== version.current) return;
      if (!session) {
        status("Sign in to GoBase");
        return;
      }
      const { data: result, error } = await api.rpc("founder_snapshot");
      if (id !== version.current) return;
      if (error || !result) {
        status("Restricted access");
        return;
      }
      if (result.challenge) {
        const challenge = await needsCode(api);
        if (id === version.current) enrolling.current = !challenge;
        if (id === version.current)
          status(
            challenge ? "Verify your identity" : "Set up an authenticator",
          );
        return;
      }
      setData(result);
    } catch {
      if (id === version.current) status("Unable to verify access");
    }
  }
  useEffect(() => {
    const subscription = api?.auth.onAuthStateChange((event) => {
      if (
        event === "SIGNED_OUT" ||
        event === "SIGNED_IN" ||
        event === "INITIAL_SESSION" ||
        event === "TOKEN_REFRESHED"
      )
        setTimeout(check, 0);
    });
    if (!api) void check();
    function hide() {
      if (enrolling.current) return;
      if (document.hidden) {
        version.current++;
        setData(null);
        status("Console locked");
      } else void check();
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      subscription?.data.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", hide);
      version.current++;
    };
  }, []);
  useEffect(() => {
    if (data) {
      const timeout = setTimeout(() => {
        version.current++;
        setData(null);
        status("Console locked");
      }, 300000);
      return () => clearTimeout(timeout);
    }
  }, [data]);
  async function exit() {
    version.current++;
    setData(null);
    status("Console locked");
    await api?.auth.signOut({ scope: "local" });
    location.assign("/");
  }
  if (!data)
    return (
      <div className={s.gate}>
        <div className={s.card}>
          <b>gobase.　 /　 PLATFORM</b>
          <h1>{state}</h1>
          {api &&
          ["Verify your identity", "Set up an authenticator"].includes(
            state,
          ) ? (
            <Authenticator
              api={api}
              challenge={state === "Verify your identity"}
              done={check}
            />
          ) : (
            <p>
              Founder access requires an approved account and an authenticator
              code.
            </p>
          )}
          <a href="/#sign-in">Go to GoBase sign-in</a>{" "}
          <button onClick={check}>Check access</button>
        </div>
      </div>
    );
  return <Dashboard data={data} refresh={check} exit={exit} />;
}
function Dashboard({
  data: d,
  refresh,
  exit,
}: {
  data: Snapshot;
  refresh: () => void;
  exit: () => void;
}) {
  const [page, go] = useState("Overview"),
    [query, search] = useState(""),
    [offset, skip] = useState(0),
    [sort, order] = useState(""),
    [reverse, flip] = useState(false);
  function open(name: string) {
    go(name);
    search("");
    skip(0);
    order("");
    flip(false);
  }
  const source = d.directories[page] || [],
    fields = Object.keys(source[0] || {}),
    rows = source.filter((r) =>
      Object.values(r).join(" ").toLowerCase().includes(query.toLowerCase()),
    );
  if (sort)
    rows.sort(
      (a, b) =>
        String(a[sort]).localeCompare(String(b[sort]), undefined, {
          numeric: true,
        }) * (reverse ? -1 : 1),
    );
  const total = d.week.reduce((a, b) => a + b, 0),
    date = new Date(d.at);
  const stats: [string, number][] = [
    ["Users", d.users],
    ["Workspaces", d.workspaces],
    ["Websites", d.websites],
    ["Email delivery", d.pending],
  ];
  const report = page === "Platform report";
  return (
    <div className={s.root}>
      <div className={s.side}>
        <div className={s.logo}>
          <BrandMark />
          gobase.
        </div>
        <div>Platform administration</div>
        <div className={s.links}>
          {pages.map((name, i) => {
            let Icon = icons[i];
            return (
              <button
                key={name}
                aria-current={page === name ? "page" : undefined}
                onClick={() => open(name)}
              >
                <Icon size={17} />
                {name}
              </button>
            );
          })}
        </div>
        <button onClick={exit}>
          <LogOut size={16} /> Sign out
        </button>
      </div>
      <div className={s.content}>
        <div className={s.line}>
          <span>Administration　 /　 {page}</span>
          <strong>Founder · MFA verified</strong>
        </div>
        <div className={s.line}>
          <h1>{page === "Overview" ? "Platform overview" : page}</h1>
          <button onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
        {page === "Admin AI" ? (
          <Assistant open={open} />
        ) : report || page === "Overview" ? (
          <>
            <div className={s.grid}>
              {stats.map(([label, n]) => (
                <button
                  key={label}
                  className={s.card}
                  onClick={() => open(label)}
                >
                  {label === "Email delivery" ? "Unsent emails" : label}
                  <b>{n.toLocaleString()}</b>
                  <span>View {label.toLowerCase()} →</span>
                </button>
              ))}
            </div>
            <div className={s.split}>
              <div className={s.card}>
                <h2>Website registrations</h2>Last 7 days　 /　 {total} new
                websites
                <div className={s.graph}>
                  {d.week.map((n, i) => (
                    <div key={i}>
                      {n}
                      <div
                        style={{
                          height: Math.max(
                            2,
                            (n * 120) / Math.max(1, ...d.week),
                          ),
                          background: i === 6 ? "#7045d8" : "#cabeff",
                        }}
                      />
                      {new Date(
                        date.getTime() - (6 - i) * 86400000,
                      ).toLocaleDateString("en", {
                        weekday: "short",
                        timeZone: "UTC",
                      })}
                    </div>
                  ))}
                </div>
              </div>
              <div className={s.dark}>
                <h2>
                  <Activity size={18} /> Platform snapshot
                </h2>
                {[
                  ["Database", "Connected"],
                  ["Email queue", d.pending],
                  ["Privacy requests", d.reviews],
                  ["Updated UTC", d.at.slice(11, 16)],
                ].map(([k, v]) => (
                  <div key={k} className={s.line}>
                    {k}
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
            </div>
            <div className={s.card}>
              <h2>{report ? "Registration summary" : "Review queue"}</h2>
              {report ? (
                <>
                  <p>
                    {total} registrations over seven days. {d.week[6]} today.
                    The busiest day recorded {Math.max(...d.week)}{" "}
                    registrations.
                  </p>
                  <button onClick={() => window.print()}>
                    Print or save PDF
                  </button>
                </>
              ) : (
                ["Privacy requests", "Email delivery", "Audit log"].map(
                  (x, i) => (
                    <button
                      className={s.review}
                      key={x}
                      onClick={() => open(x)}
                    >
                      {x}
                      <span>
                        {
                          [
                            d.reviews + " awaiting review",
                            d.pending + " unsent",
                            "Recent activity",
                          ][i]
                        }
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  ),
                )
              )}
            </div>
          </>
        ) : (
          <div className={s.card}>
            <label>
              Search {page.toLowerCase()}{" "}
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  skip(0);
                }}
              />
            </label>
            <p>Showing up to 100 records · {rows.length} matching</p>
            <div className={s.scroll}>
              {rows.length ? (
                <table>
                  {
                    <thead>
                      <tr>
                        {fields.map((f) => (
                          <th key={f}>
                            <button
                              onClick={() => {
                                flip(sort === f && !reverse);
                                order(f);
                                skip(0);
                              }}
                            >
                              {f} {sort === f ? (reverse ? "↓" : "↑") : "↕"}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                  }
                  <tbody>
                    {rows.slice(offset, offset + 10).map((r, i) => (
                      <tr key={i}>
                        {fields.map((f) => (
                          <td key={f}>
                            {String(r[f]).replace(
                              /^(\d{4}-\d\d-\d\d)T(\d\d:\d\d):.*$/,
                              "$1 $2 UTC",
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p>No matching records.</p>
              )}
            </div>
            <button disabled={!offset} onClick={() => skip(offset - 10)}>
              Previous
            </button>{" "}
            {offset / 10 + 1}{" "}
            <button
              disabled={offset + 10 >= rows.length}
              onClick={() => skip(offset + 10)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
function Assistant({ open }: { open: (page: string) => void }) {
  const [answer, set] = useState(""),
    [question, ask] = useState(""),
    [busy, wait] = useState(false);
  return (
    <>
      <div className={s.dark}>
        <h2>
          <Sparkles /> Command centre
        </h2>
        Read-only analysis of current platform totals. Your question and
        aggregate counts go to OpenRouter and its selected free model provider.
        Keep customer details and secrets out of your question.
      </div>
      <form
        className={s.card}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          wait(true);
          set("");
          try {
            const token = (await api?.auth.getSession())?.data.session
              ?.access_token;
            if (!token) throw Error();
            const res = await fetch("/api/console", {
              method: "POST",
              headers: {
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ question }),
            });
            const reply = await res.json();
            set(reply.answer || "Analysis unavailable.");
          } catch {
            set("Could not reach Admin AI.");
          } finally {
            wait(false);
          }
        }}
      >
        <h2>Ask about your platform</h2>
        <input
          style={{ width: "100%" }}
          required
          maxLength={500}
          aria-label="Ask Admin AI"
          placeholder="How many websites were added this week?"
          value={question}
          onChange={(e) => ask(e.target.value)}
        />
        <button disabled={busy}>
          {busy ? "Analysing…" : "Ask GoBase AI →"}
        </button>
        <p role="status" style={{ whiteSpace: "pre-wrap" }}>
          {answer}
        </p>
      </form>
      <div className={s.card}>
        <h2>Quick actions</h2>
        {[
          "Platform report",
          "Email delivery",
          "Privacy requests",
          "Audit log",
        ].map((label) => (
          <button className={s.review} key={label} onClick={() => open(label)}>
            {label} →
          </button>
        ))}
      </div>
    </>
  );
}
