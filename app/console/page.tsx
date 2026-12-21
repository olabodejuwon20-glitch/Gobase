"use client";
import { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { Authenticator, needsCode } from "../mfa";
import { ArrowRight } from "lucide-react";
import { Helpdesk } from "../helpdesk";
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
  "Platform health",
  "Feature controls",
  "Support",
  "Staff access",
  "Audit log",
  "Recovery",
  "Settings",
  "My account",
];
const aiPages = [
  "Command centre",
  "Conversations",
  "Platform report",
  "Alerts",
  "Task progress",
  "Schedules",
  "Activity log",
  "Knowledge & memory",
  "AI permissions",
];
const labels: Record<string, string> = {
  Users: "Account directory",
  Workspaces: "Workspace directory",
  Websites: "Website directory",
  Integrations: "Connection health",
  "Email delivery": "Delivery queue",
  "Audit log": "Administrative activity",
  "Staff access": "Administrator roles",
  Overview: "Platform overview",
  "My account": "Founder profile",
  Recovery: "Backups & recovery",
  Support: "Support inbox",
  Settings: "Platform settings",
};
function Login() {
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        wait(true);
        try {
          if (!api) throw Error();
          const { error } = await api.auth.signInWithPassword({
            email: String(f.get("email")).trim(),
            password: String(f.get("password")),
          });
          if (error) throw error;
        } catch {
          fail("Could not sign in. Check your account details and try again.");
        } finally {
          wait(false);
        }
      }}
    >
      <h1>Admin sign in</h1>Restricted access
      <label>
        Email address
        <input required type="email" autoComplete="username" name="email" />
      </label>
      <label>
        Password
        <input
          required
          type="password"
          autoComplete="current-password"
          name="password"
        />
      </label>
      <small>Only approved staff may continue</small>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{busy ? "Signing in…" : "Continue"}</button>
      <a href="/#sign-in">Go to GoBase sign-in</a>
    </form>
  );
}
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
        status(
          error?.code === "42501" ? "Access denied" : "Metrics unavailable",
        );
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
        <div className={s.brand}>
          <b>gobase.</b>
          <div>
            Platform
            <br />
            administration
          </div>
          <p>
            Private workspace for authorised staff.
            <br />
            Founder access requires two-factor authentication.
          </p>
        </div>
        <div className={s.card}>
          <b>gobase.　 /　 ADMIN</b>
          {state === "Sign in to GoBase" ? (
            <Login />
          ) : (
            <>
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
                  Founder access requires an approved account and an
                  authenticator code.
                </p>
              )}
              <a href="/#sign-in">Go to GoBase sign-in</a>{" "}
              <button onClick={check}>Check access</button>
              {state === "Access denied" && (
                <button onClick={exit}>Sign out and switch account</button>
              )}
            </>
          )}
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
  const [page, go] = useState(() =>
      location.hash === "#ai" ? "Admin AI" : "Overview",
    ),
    [query, search] = useState(""),
    [offset, skip] = useState(0),
    [sort, order] = useState(""),
    [reverse, flip] = useState(false);
  const [menu, toggle] = useState(false),
    [detail, view] = useState<Row | null>(null),
    [filter, choose] = useState(""),
    [aiTab, tab] = useState("Command centre"),
    [drawer, show] = useState(false);
  function open(name: string) {
    toggle(false);
    note("");
    view(null);
    choose("");
    show(false);
    tab("Command centre");
    history.replaceState(
      null,
      "",
      name === "Admin AI" ? "#ai" : location.pathname,
    );
    go(name);
    search("");
    skip(0);
    order("");
    flip(false);
  }
  const [ops, update] = useState<Ops | null>(null),
    [action, request] = useState<Action | null>(null),
    [feedback, note] = useState(""),
    [offline, failed] = useState(false);
  async function reload() {
    const response = await api?.rpc("console_operations");
    if (response?.error || !response?.data) {
      failed(true);
      return;
    }
    failed(false);
    update(response.data);
  }
  useEffect(() => {
    void reload();
  }, []);
  const feature = ops?.directories["Feature controls"]?.find(
    (r) => r.name === "Morning briefing",
  );
  const toggleFeature = (row: Row) =>
    request({
      cmd: row.status === "Paused" ? "Enable" : "Disable",
      choice: String(row.name),
    });
  const schedule = (
    <>
      <div className={s.dark}>
        <small>✦　ADMIN AI　 /　 FOUNDER</small>
        <h2>Morning briefing</h2>
        <p>
          Every day at 08.00 WAT · Founder inbox only. Summarise registrations,
          websites, unresolved tickets and unsent emails.
        </p>
        <small>
          {feature?.status ?? "Checking schedule"}　/　30 days of history
        </small>
      </div>
      {[
        "Preview briefing",
        "Review data access",
        feature?.status === "Paused" ? "Resume schedule" : "Pause schedule",
        "Briefing archive",
      ].map((label, i) => (
        <button
          className={s.suggestion}
          key={label}
          disabled={!feature}
          onClick={() => {
            if (i === 0) tab("Platform report");
            if (i === 1) tab("AI permissions");
            if (i === 2 && feature) toggleFeature(feature);
            if (i === 3) open("Briefings");
          }}
        >
          <i className={s.avatar}>0{i + 1}</i>
          {label}
          <strong>→</strong>
        </button>
      ))}
    </>
  );
  const ai = page === "Admin AI";
  const extras: Record<string, Row[]> = {
    "Platform health": [
      { service: "Authentication", status: "Verified" },
      { service: "Database", status: "Connected" },
      { service: "Email delivery", status: d.pending + " unsent" },
    ],
    "Staff access": [
      { role: "Founder", scope: "Platform administration", MFA: "Required" },
    ],
    "Feature controls": [
      { feature: "Admin AI", access: "Founder", scope: "Aggregate reports" },
      { feature: "Email retry", access: "Founder", scope: "Fresh MFA" },
    ],
    Settings: [
      { setting: "Console timeout", value: "5 minutes" },
      { setting: "Task approval", value: "2 minutes" },
      { setting: "Report timezone", value: "UTC" },
    ],
    "My account": [
      { role: "Founder", session: "Verified", authentication: "Two-factor" },
    ],
    Alerts: [
      { queue: "Support", waiting: ops?.tickets ?? "—" },
      { queue: "Email delivery", waiting: d.pending },
      { queue: "Privacy requests", waiting: d.reviews },
    ],
  };
  const source =
      ops && page in ops.directories
        ? ops.directories[page] || []
        : d.directories[page] || extras[page] || [],
    fields = Object.keys(source[0] || {}).filter((k) => !k.startsWith("_")),
    rows = source
      .filter((r) => !filter || r.status === filter)
      .filter((r) =>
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
    ["Support", ops?.tickets ?? 0],
  ];
  const report = page === "Platform report";
  return (
    <div className={s.root}>
      <div className={s.mobile}>
        <b>gobase.</b>
        <button onClick={() => (ai ? open("Overview") : show(true))}>
          {ai ? "Overview" : "✦ AI"}
        </button>
        <button onClick={() => toggle(!menu)} aria-expanded={menu}>
          Menu
        </button>
      </div>
      <div className={s.side} data-open={menu}>
        <div className={s.logo}>gobase.</div>
        <div>{ai ? "ADMIN　 /　 AI" : "Platform administration"}</div>
        {ai && (
          <button onClick={() => open("Overview")}>
            ←　 Platform overview
          </button>
        )}
        <div className={s.links}>
          {(ai ? aiPages : pages).map((name, i) => (
            <div key={name}>
              {!ai && [0, 4, 9].includes(i) && (
                <small>
                  {i === 0
                    ? "WORKSPACE"
                    : i === 4
                      ? "OPERATIONS"
                      : "SECURITY & SETTINGS"}
                </small>
              )}
              <button
                aria-current={(ai ? aiTab : page) === name ? "page" : undefined}
                onClick={() => {
                  toggle(false);
                  if (ai) tab(name);
                  else open(name);
                }}
              >
                <em>
                  {ai
                    ? aiTab === name
                      ? "●"
                      : "○"
                    : String(i + 1).padStart(2, "0")}
                </em>
                {name}
              </button>
            </div>
          ))}
        </div>
        {!ai && (
          <>
            <button className={s.exit} onClick={exit}>
              Exit to sign in　→
            </button>
            <button className={s.purple} onClick={() => show(true)}>
              ✦　Admin AI
            </button>
          </>
        )}
      </div>
      <div className={s.content}>
        {ai ? (
          <div className={s.line}>
            <b style={{ color: "#7045d8", fontSize: 18 }}>✦　GoBase AI</b>
            <button className={s.light} onClick={() => open("Overview")}>
              ← Overview
            </button>
          </div>
        ) : (
          <div className={s.context}>
            <span>Administration　 /　 {page}</span>
            <button onClick={refresh}>
              Refresh　 •　 {d.at.slice(11, 16)} UTC
            </button>
            <button onClick={() => open("My account")}>OJ　Founder</button>
          </div>
        )}
        <div className={s.line}>
          <h1>
            {ai
              ? aiTab
              : detail
                ? page === "Support"
                  ? "Ticket #" + detail.ticket
                  : page === "Recovery"
                    ? "Restore rehearsal"
                    : String(Object.values(detail)[0])
                : labels[page] || page}
          </h1>
          {!ai && (
            <button
              onClick={() => open(page === "Alerts" ? "Overview" : "Alerts")}
            >
              {page === "Alerts"
                ? "← Overview"
                : page === "Overview"
                  ? "Review alerts　→"
                  : "Notifications　→"}
            </button>
          )}
        </div>
        {offline && (
          <div role="alert">
            Operations unavailable. <button onClick={reload}>Retry</button>
          </div>
        )}
        {feedback && <div role="status">{feedback}</div>}
        {action && (
          <ReviewChange
            action={action}
            close={() => request(null)}
            finish={(value) => {
              update(value);
              note(action.cmd + " · Completed");
              request(null);
              view(null);
              choose("");
              skip(0);
            }}
          />
        )}
        {drawer && (
          <Modal close={() => show(false)} drawer>
            <h2>Assistant</h2>
            <p>{page}　/　Founder</p>
            <div className={s.card}>
              <strong>✦ GoBase AI</strong>
              <p>
                {d.pending} unsent emails and {d.reviews} privacy requests.
                Review the queues before taking action.
              </p>
              <button
                className={s.review}
                onClick={() => open("Email delivery")}
              >
                Delivery queue →
              </button>
            </div>
            <button className={s.approve} onClick={() => open("Admin AI")}>
              Open command centre
            </button>
          </Modal>
        )}
        {page === "Admin AI" ? (
          <Assistant
            schedule={schedule}
            open={open}
            current={aiTab}
            tab={tab}
          />
        ) : report || page === "Overview" ? (
          <>
            <div className={s.grid}>
              {stats.map(([label, n]) => (
                <button
                  key={label}
                  className={s.card}
                  onClick={() => open(label)}
                >
                  {label === "Support" ? "Open tickets" : label}
                  <b>
                    {label === "Support" && !ops ? "—" : n.toLocaleString()}
                  </b>
                  <span>
                    {label === "Websites"
                      ? "+" + total + " this week"
                      : label === "Support"
                        ? "Needs attention"
                        : "View " + label.toLowerCase() + " →"}
                  </span>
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
                          background:
                            n === Math.max(...d.week) && n > 0
                              ? "#7045d8"
                              : "#cabeff",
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
                <h2>Platform health</h2>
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
            <div className={s.card} id="attention">
              <h2>{report ? "Registration summary" : "Needs attention"}</h2>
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
                ["Privacy requests", "Email delivery", "Support"].map(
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
                            (ops?.tickets ?? "—") + " open tickets",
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
        ) : detail ? (
          <>
            <div className={s.split}>
              <div className={s.card}>
                <h2>
                  {page === "Recovery"
                    ? "Rehearsal checklist"
                    : page === "Support"
                      ? "Conversation"
                      : page + " details"}
                </h2>{" "}
                {page === "Support" && (
                  <Helpdesk
                    client={api ?? undefined}
                    id={String(detail._id)}
                    changed={reload}
                  />
                )}
                {page === "Recovery" && (
                  <>
                    <strong>Temporary tables only</strong>
                    <p className={s.fact}>
                      Create empty tables isolated from live websites
                    </p>
                    <p className={s.fact}>
                      Check counts, unique domains and workspace references
                    </p>
                    <p className={s.fact}>
                      Discard test data after the transaction
                    </p>
                  </>
                )}
                {page !== "Support" && page !== "Recovery" && (
                  <>
                    {Object.entries(detail)
                      .filter(([key]) => !key.startsWith("_"))
                      .map(([k, value]) => (
                        <p key={k} className={s.fact}>
                          {k}　<strong>{value}</strong>
                        </p>
                      ))}
                  </>
                )}
              </div>
              <div className={s.dark}>
                <small>PLATFORM　 /　 ADMIN</small>
                <h2>{page}</h2>
                {fields.map((f, i) => (
                  <p className={s.fact} key={f}>
                    0{i + 1}　 {f} · {detail[f]}
                  </p>
                ))}
              </div>
            </div>
            <div className={s.card}>
              <button onClick={() => view(null)}>← Back to {page}</button>
              {page === "Users" && detail._id && detail._role !== "Founder" && (
                <>
                  <button
                    onClick={() =>
                      request({
                        cmd:
                          detail.status === "Suspended"
                            ? "Reactivate"
                            : "Suspend",
                        target: detail,
                      })
                    }
                  >
                    {detail.status === "Suspended"
                      ? "Reactivate account"
                      : "Review suspension"}
                  </button>
                  <button
                    onClick={() =>
                      request({
                        cmd:
                          detail._role === "Support"
                            ? "Remove support"
                            : "Grant support",
                        target: detail,
                      })
                    }
                  >
                    {detail._role === "Support"
                      ? "Remove support"
                      : "Grant support access"}
                  </button>
                </>
              )}
              {page === "Users" && detail._id && (
                <button
                  onClick={() => {
                    open("Workspaces");
                    search(String(detail._id));
                  }}
                >
                  Owned workspaces →
                </button>
              )}
              {page === "Workspaces" && detail._id && (
                <>
                  <button
                    onClick={() => {
                      open("Members");
                      search(String(detail._id));
                    }}
                  >
                    Manage members →
                  </button>
                  <button
                    onClick={() =>
                      request({ cmd: "Rename workspace", target: detail })
                    }
                  >
                    Rename workspace
                  </button>
                  <button
                    onClick={() => {
                      open("Websites");
                      search(String(detail._id));
                    }}
                  >
                    Browse websites →
                  </button>
                </>
              )}
              {page === "Members" && (
                <>
                  {["Viewer", "Client admin", "Content editor"]
                    .filter((role) => role !== detail.role)
                    .map((role) => (
                      <button
                        key={role}
                        onClick={() =>
                          request({
                            cmd: "Change role",
                            target: detail,
                            choice: role,
                          })
                        }
                      >
                        Make {role}
                      </button>
                    ))}
                  <button
                    onClick={() =>
                      request({ cmd: "Revoke access", target: detail })
                    }
                  >
                    Revoke access
                  </button>
                </>
              )}
              {page === "Staff access" && detail.role === "Support" && (
                <button
                  onClick={() =>
                    request({ cmd: "Remove support", target: detail })
                  }
                >
                  Remove support
                </button>
              )}
              {page === "Feature controls" && ops && (
                <button onClick={() => toggleFeature(detail)}>
                  {detail.status === "Paused" ? "Enable" : "Disable"}{" "}
                  {detail.name}
                </button>
              )}
              {page === "My account" && detail.status === "Other" && (
                <button
                  onClick={() =>
                    request({ cmd: "Revoke session", target: detail })
                  }
                >
                  Revoke session
                </button>
              )}
              {page === "Recovery" && (
                <button
                  onClick={() =>
                    request({ cmd: "Rehearse restore", target: detail })
                  }
                >
                  Rehearse restore
                </button>
              )}
              {page === "Alerts" && (
                <button onClick={() => open(String(detail.queue))}>
                  Open queue →
                </button>
              )}
              {page === "Email delivery" && (
                <button onClick={() => open("Admin AI")}>Review tasks →</button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className={s.desc}>
              {page === "Users"
                ? "Manage platform membership and investigate access issues."
                : page === "Recovery"
                  ? "Website and workspace configuration · Daily at 08.15 UTC · Seven-day retention. Rehearse in temporary tables. Full database and media recovery are separate."
                  : page === "Support"
                    ? "Review requests from signed-in GoBase users. Replies stay in the ticket thread."
                    : page === "Integrations"
                      ? "Most recent production sync records. A missing record does not establish connection failure."
                      : "Review " +
                        page.toLowerCase() +
                        " and inspect individual records."}
            </div>
            {(source.length > 0 || page === "Support") && (
              <div className={s.metrics}>
                {(page === "Support"
                  ? [
                      ["Open", ops?.tickets ?? 0],
                      ["Urgent", ops?.urgent ?? 0],
                      ["Resolved", ops?.resolved ?? 0],
                    ]
                  : [
                      [
                        page,
                        page === "Users"
                          ? d.users
                          : page === "Workspaces"
                            ? d.workspaces
                            : page === "Websites"
                              ? d.websites
                              : source.length,
                      ],
                      ["Matching", rows.length],
                      [
                        "Shown",
                        Math.min(10, Math.max(rows.length - offset, 0)),
                      ],
                    ]
                ).map(([name, n]) => (
                  <div key={name}>
                    {name}
                    <b>{n}</b>
                    <hr />
                  </div>
                ))}
              </div>
            )}
            <div className={s.card}>
              {page === "Recovery" && (
                <button
                  className={s.approve}
                  onClick={() => request({ cmd: "Create snapshot" })}
                >
                  Create snapshot
                </button>
              )}
              {page === "Audit log" && (
                <button onClick={() => open("Operations")}>
                  Administrator actions →
                </button>
              )}
              {page === "Staff access" && (
                <button onClick={() => open("Users")}>
                  Manage access in Users →
                </button>
              )}
              {page === "Settings" &&
                ops?.directories["Feature controls"]
                  ?.filter((x) => x.name === "Maintenance")
                  .map((x) => (
                    <button key="maintenance" onClick={() => toggleFeature(x)}>
                      {x.status === "Paused"
                        ? "Review maintenance"
                        : "End maintenance"}
                    </button>
                  ))}
              {page === "Settings" && (
                <button onClick={() => open("Feature controls")}>
                  Change platform controls →
                </button>
              )}
              {page === "Support" && (
                <button
                  onClick={() => {
                    void reload();
                  }}
                >
                  Refresh tickets
                </button>
              )}
              {page === "Support" && (
                <button onClick={() => open("Privacy requests")}>
                  Privacy requests →
                </button>
              )}
              {page === "My account" && (
                <button onClick={exit}>Sign out</button>
              )}
              <div className={s.tools}>
                <input
                  placeholder="Search"
                  aria-label="Search records"
                  type="search"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value);
                    skip(0);
                  }}
                />
                {fields.includes("status") && (
                  <select
                    aria-label="Filter by status"
                    value={filter}
                    onChange={(e) => {
                      choose(e.target.value);
                      skip(0);
                    }}
                  >
                    <option value="">Status</option>
                    {Array.from(new Set(source.map((r) => r.status))).map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                )}
                <button
                  onClick={() => {
                    order(fields[0]);
                    flip(!reverse);
                    skip(0);
                  }}
                >
                  Sort {reverse ? "↓" : "↑"}
                </button>
              </div>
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
                          <th> </th>
                        </tr>
                      </thead>
                    }
                    <tbody>
                      {rows.slice(offset, offset + 10).map((r, i) => (
                        <tr key={i}>
                          {fields.map((f, j) => (
                            <td key={f}>
                              {!j && (
                                <i className={s.avatar}>
                                  {String(r[f]).slice(0, 2).toUpperCase()}
                                </i>
                              )}
                              <span
                                className={f === "status" ? s.badge : undefined}
                              >
                                {String(r[f]).replace(
                                  /^(\d{4}-\d\d-\d\d)T(\d\d:\d\d):.*$/,
                                  "$1 $2 UTC",
                                )}
                              </span>
                            </td>
                          ))}
                          <td>
                            <button onClick={() => view(r)}>View →</button>
                          </td>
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
          </>
        )}
      </div>
    </div>
  );
}
function Modal({
  children,
  close,
  drawer = false,
}: {
  children: React.ReactNode;
  close: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={drawer ? "Assistant" : "Review task"}
      ref={ref}
      className={drawer ? s.drawer : s.modal}
      onCancel={close}
    >
      <div className={s.line}>
        <b>✦ GoBase AI</b>
        <button className={s.light} onClick={close}>
          Close　×
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Assistant({
  schedule,
  open,
  current,
  tab,
}: {
  open: (page: string) => void;
  schedule: React.ReactNode;
  current: string;
  tab: (page: string) => void;
}) {
  const [chats, save] = useState<string[]>([]);
  const prompt = useRef<HTMLInputElement>(null);

  const tools = useTasks();
  const [answer, set] = useState(""),
    [question, ask] = useState(""),
    [busy, wait] = useState(false);
  const home = current === "Command centre";
  const help: Record<string, string> = {
    "AI permissions":
      "Only a verified founder can approve tasks. Email retries require a fresh authenticator code.",
    "Knowledge & memory":
      "AI receives aggregate platform counts and your question. Conversation text stays in this view until you leave it. Do not include secrets.",
    Alerts: "Review emails and open privacy requests in the platform queues.",
    "Platform report":
      "Save a current report in your task activity or open a printable summary.",
  };
  return (
    <div className={s.ai}>
      <div>
        {home ? (
          <>
            <div className={s.dark}>
              <small>✦　ADMIN AI　 /　 FOUNDER</small>
              <h2>
                Good{" "}
                {new Date().getHours() < 12
                  ? "morning"
                  : new Date().getHours() < 18
                    ? "afternoon"
                    : "evening"}
                , OJ.
              </h2>
              <p>
                Review your platform, inspect delivery issues or prepare a task
                for approval.
              </p>
              <form
                className={s.card}
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busy || tools.working) return;
                  const cmd = question.trim().toLowerCase();
                  if (
                    cmd.startsWith("/") ||
                    /^(run|generate|save|create|check|retry|diagnose)\b/.test(
                      cmd,
                    )
                  ) {
                    ask("");
                    if (cmd === "/report" || cmd.includes("report")) {
                      set("Review the platform report task below.");
                      return tools.run("report");
                    }
                    if (cmd === "/retry" || cmd.includes("retry")) {
                      set(
                        "Select an eligible message below to review a retry.",
                      );
                      tools.select("");
                      return tools.run("list");
                    }
                    if (
                      cmd === "/diagnostics" ||
                      /queue|diagnostic/.test(cmd)
                    ) {
                      set("Review the email diagnostics task below.");
                      return tools.run("diagnostics");
                    }
                    set(
                      "Supported commands are /report, /diagnostics and /retry.",
                    );
                    return;
                  }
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
                    if (reply.answer)
                      save((c) =>
                        [question + " — " + reply.answer, ...c].slice(0, 10),
                      );
                  } catch {
                    set("Could not reach Admin AI.");
                  } finally {
                    wait(false);
                  }
                }}
              >
                <input
                  style={{ width: "100%" }}
                  required
                  maxLength={500}
                  ref={prompt}
                  aria-label="Ask Admin AI"
                  placeholder="How many websites were added this week?"
                  value={question}
                  onChange={(e) => ask(e.target.value)}
                />
                <div className={s.line}>
                  Overview · Founder
                  <button className={s.purple} disabled={busy || tools.working}>
                    {busy ? "Analysing…" : "Ask　↑"}
                  </button>
                </div>
                <p role="status" style={{ whiteSpace: "pre-wrap" }}>
                  {answer}
                </p>
              </form>
              <p className={s.advice}>
                Questions and platform totals go to OpenRouter and its selected
                free model provider. Keep secrets and customer details out.
              </p>
            </div>
            {[
              "Investigate delayed receipts",
              "Review this week’s registrations",
              "Check eligible retries",
            ].map((name, i) => (
              <button
                className={s.suggestion}
                key={name}
                disabled={tools.working}
                onClick={() => {
                  if (i === 2) tab("Task progress");
                  else void tools.run(i ? "report" : "diagnostics");
                }}
              >
                <i className={s.avatar}>0{i + 1}</i>
                {name}
                <strong>→</strong>
              </button>
            ))}
          </>
        ) : current === "Conversations" ? (
          <div className={s.card}>
            <h2>Recent conversations</h2>
            {chats.length
              ? chats.map((x, i) => (
                  <p className={s.fact} key={i}>
                    {x}
                  </p>
                ))
              : "No conversations in this session."}
          </div>
        ) : current === "Schedules" ? (
          schedule
        ) : help[current] ? (
          <div className={s.dark}>
            <small>✦　ADMIN AI</small>
            <h2>{current}</h2>
            <p>{help[current]}</p>
            <button
              className={s.approve}
              onClick={() =>
                current === "Platform report" || current === "Alerts"
                  ? open(current)
                  : tab("Task progress")
              }
            >
              {current === "Platform report"
                ? "Printable summary"
                : current === "Alerts"
                  ? "Review alerts"
                  : "Manage tasks"}{" "}
              →
            </button>
          </div>
        ) : null}
        {(home ||
          current === "Activity log" ||
          current === "Task progress" ||
          current === "Platform report" ||
          tools.selected) && <TaskPanel tools={tools} />}
      </div>
      <div className={s.card}>
        <h2>{home ? "Your workspace" : "Related tools"}</h2>Founder　/　Live
        data
        {[
          "Alerts",
          "Schedules",
          "Knowledge & memory",
          "AI permissions",
          "Activity log",
          "Conversations",
        ].map((x) => (
          <button key={x} className={s.review} onClick={() => tab(x)}>
            {x}
            <strong>→</strong>
          </button>
        ))}
        <button
          className={s.purple}
          onClick={() => {
            tab("Command centre");
            requestAnimationFrame(() => prompt.current?.focus());
          }}
        >
          Ask GoBase AI
        </button>
      </div>
    </div>
  );
}
const titles = {
  report: "Save platform report",
  diagnostics: "Check email queue",
  retry: "Advance email retry",
};
type Task = {
  id: string;
  task: keyof typeof titles;
  created: string;
  expires: string;
  finished: string | null;
  message: string | null;
  audience: string | null;
  scheduled: string;
  status: string;
  result: Record<string, number> | null;
};
type Tasks = {
  queue: { id: string; kind: string; available_at: string }[] | null;
  history: Task[] | null;
};
function useTasks() {
  const [tasks, update] = useState<Tasks>({ queue: null, history: null }),
    [working, work] = useState(true),
    [notice, notify] = useState(""),
    [selected, select] = useState("");
  const serial = useRef(0);
  async function run(command: string, ref?: string, code?: string) {
    const n = ++serial.current;
    work(true);
    notify("");
    try {
      if (!api) throw Error();
      if (code !== undefined) {
        const factor = (await api.auth.mfa.listFactors()).data?.totp[0];
        if (
          !factor ||
          !/^\d{6}$/.test(code) ||
          (await api.auth.mfa.challengeAndVerify({ factorId: factor.id, code }))
            .error
        ) {
          notify("Verification failed. Use a fresh six-digit code.");
          return;
        }
      }
      const { data, error } = await api.rpc("console_task", {
        command,
        ref: ref ?? null,
      });
      if (n !== serial.current) return;
      if (error || !data) throw Error();
      update(data);
      const target = data.history?.find((r: Task) => r.id === ref);
      if (command === "approve" || command === "cancel") {
        select("");
        notify(target?.status || "Check the activity log for the result.");
      } else if (command !== "list") select(data.history[0].id);
    } catch {
      if (n === serial.current)
        notify(
          "Could not confirm task status. Refresh the log before trying again. Approvals expire after two minutes.",
        );
    } finally {
      if (n === serial.current) work(false);
    }
  }
  useEffect(() => {
    void run("list");
  }, []);
  return { tasks, working, notice, selected, select, run };
}
function TaskPanel({ tools }: { tools: ReturnType<typeof useTasks> }) {
  const { tasks, working, notice, selected, select, run } = tools;
  const [code, input] = useState("");
  const history = tasks.history || [],
    active = history.find(
      (t) => t.id === selected && t.status === "Awaiting approval",
    );
  const date = (s: string) => new Date(s).toLocaleString();
  return (
    <div className={s.card}>
      <h2>Founder tasks</h2>
      <p>
        Choose a task or type /report, /diagnostics or /retry above. Review each
        action before it runs.
      </p>
      {active ? (
        <Modal
          close={() => {
            input("");
            select("");
          }}
          key={active.id}
        >
          <h2>Approve action</h2>
          <div className={s.card}>
            <h2>{titles[active.task]}</h2>
            <p>
              {active.task === "retry"
                ? "Move the " +
                  active.audience +
                  " email " +
                  active.message +
                  " forward from " +
                  date(active.scheduled) +
                  ". The next worker run can send it to the original recipient. A sent email cannot be recalled."
                : active.task === "report"
                  ? "Save current registration, website, workspace and privacy request totals in your activity log."
                  : "Count unsent, leased, due and expired emails. Save the counts without sending any messages."}
            </p>
            <p>Approval expires {date(active.expires)}</p>
            {active.task === "retry" && (
              <label>
                Fresh authenticator code{" "}
                <input
                  className={s.otp}
                  value={code}
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  onChange={(e) => input(e.target.value.replace(/\D/g, ""))}
                />
              </label>
            )}
          </div>
          <p role="status">{notice}</p>
          <div>
            <button
              className={s.approve}
              disabled={
                working || (active.task === "retry" && code.length !== 6)
              }
              onClick={() => {
                input("");
                void run(
                  "approve",
                  active.id,
                  active.task === "retry" ? code : undefined,
                );
              }}
            >
              Approve and run
            </button>
            <button
              className={s.cancel}
              disabled={working}
              onClick={() => {
                input("");
                void run("cancel", active.id);
              }}
            >
              Cancel task
            </button>
          </div>
        </Modal>
      ) : (
        <>
          {(["report", "diagnostics"] as const).map((cmd) => (
            <button
              className={s.review}
              key={cmd}
              disabled={working}
              onClick={() => run(cmd)}
            >
              {titles[cmd]} →
            </button>
          ))}
          <h3>Eligible retries</h3>
          {tasks.queue?.length
            ? tasks.queue.map((row) => (
                <button
                  key={row.id}
                  className={s.review}
                  disabled={working}
                  onClick={() => run("retry", row.id)}
                >
                  {row.kind} · {row.id.slice(0, 8)} · {date(row.available_at)} →
                </button>
              ))
            : !working &&
              !notice && (
                <p>No deferred messages eligible for an earlier retry.</p>
              )}
        </>
      )}
      <p role="status">{working ? "Checking task status…" : notice}</p>
      <h2>
        Task activity{" "}
        <button disabled={working} onClick={() => run("list")}>
          Refresh
        </button>
      </h2>
      {!history.length && !working && !notice && <p>No tasks yet.</p>}
      {history.map((t) => (
        <div key={t.id} className={s.entry}>
          <b>
            {titles[t.task]} {t.message}
          </b>{" "}
          · {t.status}
          <div>
            {date(t.created)} {t.finished && "→ " + date(t.finished)}
          </div>
          {t.result &&
            Object.entries(t.result).map(([key, value]) => (
              <div key={key}>
                {key} · {value}
              </div>
            ))}
          {!active && t.status === "Awaiting approval" && (
            <button
              disabled={working}
              onClick={() => {
                input("");
                select(t.id);
              }}
            >
              Review →
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
type Ops = {
  directories: Snapshot["directories"];
  tickets: number;
  urgent: number;
  resolved: number;
};
type Action = { cmd: string; target?: Row; choice?: string };
function ReviewChange({
  action,
  finish,
  close,
}: {
  action: Action;
  finish: (ops: Ops) => void;
  close: () => void;
}) {
  const { cmd, target, choice } = action;
  const sensitive =
    (cmd === "Enable" && choice === "Maintenance") ||
    [
      "Suspend",
      "Reactivate",
      "Remove support",
      "Grant support",
      "Rename workspace",
      "Change role",
      "Revoke access",
      "Revoke session",
    ].includes(cmd);
  const [busy, set] = useState(false),
    [error, fail] = useState("");
  const info: Record<string, string> = {
    Suspend:
      "End all sessions and block this account from signing in. Website data is retained.",
    Reactivate:
      "Allow this account to sign in again. Old sessions remain revoked.",
    "Grant support":
      "Allow this account to read and reply to all GoBase support tickets with MFA. No access to the founder console.",
    "Remove support": "Remove access to other customers’ tickets.",
    "Rename workspace":
      "The new name will be visible to its members. Website URLs will stay the same.",
    "Change role": "Update permissions for this member on this website only.",
    "Revoke access":
      "Remove this member from the selected website. Their other websites remain unchanged.",
    "Revoke session":
      "Sign out this other session. Your current session stays active.",
    "Create snapshot":
      "Copy workspace names and website configuration to private storage in this database. Customer records, credentials and files are excluded.",
    "Rehearse restore":
      "Load this snapshot into empty temporary tables and check counts, unique domains and workspace references. Live websites stay unchanged.",
  };
  return (
    <Modal close={close}>
      <h2>
        {cmd}{" "}
        {choice || target?.account || target?.name || target?.session || ""}?
      </h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!api || busy) return;
          const form = new FormData(e.currentTarget);
          set(true);
          fail("");
          try {
            if (sensitive) {
              const factor = (await api.auth.mfa.listFactors()).data?.totp[0];
              if (
                !factor ||
                (
                  await api.auth.mfa.challengeAndVerify({
                    factorId: factor.id,
                    code: String(form.get("code")),
                  })
                ).error
              ) {
                fail("Enter a fresh authenticator code.");
                return;
              }
            }
            const { data, error } = await api.rpc("console_operations", {
              cmd,
              target_id: target?._id ?? null,
              choice: choice ?? form.get("value"),
            });
            if (error) throw error;
            finish(data);
          } catch {
            fail("Change not confirmed. Refresh to check the current state.");
          } finally {
            set(false);
          }
        }}
      >
        <div className={s.card}>
          <p>
            {info[cmd] ||
              (
                {
                  "Morning briefing":
                    "Daily at 08.00 WAT. Reports stay inside this console. No email or external AI calls.",
                  "AI analysis":
                    "Controls whether questions can be sent to OpenRouter. Local tasks remain available.",
                  "WordPress registration":
                    "Controls new WordPress site registrations. Existing connections stay available.",
                  Maintenance:
                    "Pauses sign-in and registration in the workspace and client portal forms for 15 minutes. Notify users first. Active sessions, APIs and the founder console stay available.",
                  "Ticket intake":
                    "Controls new tickets. Existing threads remain accessible.",
                } as Record<string, string>
              )[choice || ""]}
          </p>
          {target?.domain && (
            <p>
              {target.account} · {target.domain} · {target.role}
            </p>
          )}
          {target?._id && (
            <p style={{ overflowWrap: "anywhere" }}>Reference　{target._id}</p>
          )}
          {cmd === "Rename workspace" && (
            <label>
              New name
              <input
                name="value"
                required
                maxLength={64}
                defaultValue={target?.name}
              />
            </label>
          )}
          {sensitive && (
            <label>
              Verify your identity
              <input
                name="code"
                className={s.otp}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoComplete="one-time-code"
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
        <button
          disabled={busy}
          className={s.approve}
          style={
            ["Suspend", "Remove support", "Revoke session"].includes(cmd)
              ? { background: "#ad4035" }
              : {}
          }
        >
          {busy ? "Verifying…" : "Confirm " + cmd.toLowerCase()}
        </button>
        <button
          type="button"
          className={s.cancel}
          onClick={close}
          disabled={busy}
        >
          Cancel
        </button>
      </form>
    </Modal>
  );
}
