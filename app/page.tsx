"use client";
import { Landing, SetupGuide } from "./landing";
import { PublicLinks } from "./public-links";
import { Privacy } from "./privacy";
import { Authenticator, needsCode } from "./mfa";
import { useEffect, useState, useRef, FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  LayoutGrid,
  Globe,
  Link2,
  Users,
  Activity,
  SlidersHorizontal,
  PanelLeft,
  ChevronsUpDown,
  ChevronRight,
  Search,
  Bell,
  Plus,
  UserPlus,
  PanelsTopLeft,
  TriangleAlert,
  ArrowRight,
  Ellipsis,
  CircleHelp,
  Upload,
  X,
  Menu,
  Check,
} from "lucide-react";
import { CopyText, ModePicker, RolePicker } from "./roles";
import Setup from "./setup";
import Modules from "./modules";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// Supabase may consume the recovery fragment before React subscribes.
const recoveryLink = typeof window !== "undefined" &&
  new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
const api = url && key ? createClient(url, key) : null;
type Site = {
  id: string;
  name: string;
  domain: string;
  platform: string;
  workspace: string;
  created: string;
  client?: string;
  public_content?: boolean;
  modules?: string[];
  purpose?: string;
  status?: string;
};
type Space = { mode?: string; name: string; id: string; owner: string };
type Grant = {
  role?: string;
  id: string;
  site: string;
  email: string;
  member: string | null;
  expires: string;
};
type Data = {
  sites: Site[];
  workspaces: Space[];
  access: Grant[];
  events: string[];
};
const empty: Data = { sites: [], workspaces: [], access: [], events: [] };
const sample: Data = {
  workspaces: [{ id: "studio", name: "Nexolab Studio", owner: "demo" }],
  access: [],
  events: [],
  sites: [
    "Forma Studio",
    "Bloom Journal",
    "Atlas Works",
    "Oak & Co",
    "Northline",
  ].map((name, i) => ({
    name,
    id: String(i),
    workspace: "studio",
    platform: i % 2 ? "WordPress" : "GoBase",
    domain: [
      "forma.studio",
      "bloomjournal.co",
      "atlasworks.io",
      "oakandco.com",
      "northline.design",
    ][i],
    status: ["Ready", "Sync failed", "Ready", "Connected", "Ready"][i],
    created: [
      "8 min ago",
      "24 min ago",
      "2 hours ago",
      "4 hours ago",
      "Yesterday",
    ][i],
  })),
};
const navigation = [
  "Overview",
  "Websites",
  "Connections",
  "Team",
  "Activity",
  "Settings",
];
const icons = [LayoutGrid, Globe, Link2, Users, Activity, SlidersHorizontal];
function Orbit() {
  return (
    <div className="orbit" aria-hidden>
      <svg viewBox="0 0 500 180">
        <g fill="none" stroke="#9889d988">
          <ellipse
            cx="255"
            cy="96"
            rx="249"
            ry="48"
            transform="rotate(-12 255 96)"
          />
          <ellipse
            cx="260"
            cy="84"
            rx="196"
            ry="67"
            transform="rotate(16 260 84)"
          />
          <ellipse cx="270" cy="90" rx="135" ry="112" />
        </g>
        {[
          [61, 98],
          [160, 158],
          [409, 22],
          [451, 111],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="6"
            stroke="white"
            strokeWidth="2"
            fill={i % 2 ? "#087F68" : "#6E55C5"}
          />
        ))}
      </svg>
      {[0, 1, 2].map((i) => (
        <div key={i} className={"window w" + i}>
          <small>● ● ●</small>
          <div>
            {i === 2 && (
              <svg viewBox="0 0 120 72">
                <rect width="28" height="72" fill="#102638" />
                <path stroke="white" d="M6 14h16 M6 24h16 M6 34h16" />
                <path
                  stroke="#a794ff"
                  strokeWidth="13"
                  d="M36 20h22 M89 20h22"
                />
                <path stroke="#6ddbc1" strokeWidth="13" d="M62 20h23" />
                <path
                  stroke="#087f68"
                  strokeWidth="3"
                  fill="none"
                  d="M37 61l16-9 10 4 16-14 12 8 20-10"
                />
              </svg>
            )}
          </div>
        </div>
      ))}
      <Link2 />
    </div>
  );
}
export default function Home() {
  const [data, set] = useState<Data>(empty),
    [account, user] = useState(""),
    [uid, identify] = useState(""),
    [ready, start] = useState(false),
    [space, select] = useState(""),
    [page, go] = useState("Overview"),
    [modal, show] = useState(""),
    [selected, pick] = useState(""),
    [filter, limit] = useState("All"),
    [search, query] = useState(""),
    [notice, tell] = useState(""),
    [slim, collapse] = useState(false),
    [drawer, open] = useState(false),
    [pendingEmail, pending] = useState(""),
    [busy, wait] = useState(false);
  const [focus, focusSite] = useState(""),
    [tab, initial] = useState("home"),
    [counts, count] = useState<Record<string, number>>({});
  const [requiresConfirmation, setRequiresConfirmation] = useState(true);
  useEffect(() => {
    if (!url || !key || account) return;
    const controller = new AbortController();
    fetch(url + "/auth/v1/settings", {
      headers: { apikey: key },
      cache: "no-store",
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((settings) =>
        setRequiresConfirmation(settings?.mailer_autoconfirm !== true),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [account]);
  const [mode, choose] = useState("Business owner"),
    [invited, inviteRole] = useState("Viewer");
  const dialog = useRef<HTMLDialogElement>(null);
  const w = data.workspaces.find((x) => x.id === space) || data.workspaces[0],
    modeNow = w?.mode || "Business owner",
    owner = w?.owner === uid,
    seed = w?.id === "studio" && !api;
  const sites = data.sites.filter((s) => s.workspace === w?.id),
    current = sites.find((s) => s.id === focus),
    site = sites.find((s) => s.id === selected),
    grants = data.access.filter((g) => sites.some((s) => s.id === g.site)),
    connections = sites.filter((s) => ["WordPress", "Shopify"].includes(s.platform)),
    warning = sites.find((s) => s.status === "Sync failed");
  const events = [
    ...data.events
      .filter((e) => e.startsWith(w?.id + "|"))
      .map((e) => e.split("|").slice(1).join("|")),
    ...(seed
      ? [
          "Website registered · Forma Studio · 8 min ago",
          "WordPress sync failed · Bloom Journal · 24 min ago",
          "Invitation sent · Ada Bello · 1 hour ago",
          "Post published · Atlas Works · 2 hours ago",
        ]
      : []),
  ];
  const recovery = useRef(recoveryLink);
  const lastUser = useRef("");
  const version = useRef(0);
  const [challenge, challengeUser] = useState(false);
  async function refresh() {
    const request = ++version.current;
    if (!api) return;
    const auth = await api.auth.getSession(),
      me = auth.data.session?.user;
    if (request !== version.current) return;
    const required = !!me && await needsCode(api);
    if (request !== version.current) return;
    challengeUser(required);
    if (required || !me) {
      user("");
      identify("");
      set(empty);
      return;
    }
    if (recovery.current) {
      recovery.current = false;
      popup("Change password");
    }
    const [a, b, c, logs] = await Promise.all([
      ...["workspaces", "sites", "access"].map((x) => api.from(x).select("*")),
      api
        .from("activity_log")
        .select("*")
        .order("created", { ascending: false }),
    ]);
    if (request !== version.current) return;
    if (a.error || b.error || c.error || logs.error)
      throw Error(
        "Cannot load workspace. Check the Supabase migration and connection.",
      );
    const summary = await api.rpc("site_summary");
    if (summary.error) throw summary.error;
    const totals = summary.data.map((x: any) => [x.site_id, Number(x.replies)]);
    for (const s of b.data) {
      const x = summary.data.find((r: any) => r.site_id === s.id);
      if (!x) continue;
      s.created = x.last_change;
      s.status =
        s.platform === "GoBase"
          ? "Ready"
          : !x.connection
            ? "Registered"
            : ["Request failed", "WordPress request failed"].includes(x.connection)
              ? "Sync failed"
              : x.connection === "Disconnected" || x.connection.startsWith("Disconnected WordPress")
                ? "Disconnected"
                : "Last check OK";
    }
    if (request !== version.current) return;
    count(Object.fromEntries(totals));
    lastUser.current = me.id;
    user(me.email || "");
    identify(me.id);
    set({
      workspaces: a.data,
      sites: b.data,
      access: c.data,
      events: logs.data.map(
        (e) =>
          e.workspace +
          "|" +
          e.operation +
          " · " +
          e.target +
          " · " +
          new Date(e.created).toLocaleString(),
      ),
    });
  }
  useEffect(() => {
    if (!api) {
      try {
        set(
          JSON.parse(localStorage.getItem("gobase-preview") || "null") ||
            sample,
        );
      } catch {
        set(sample);
      }
      user("Olabode Juwon");
      identify("demo");
      start(true);
    } else {
      refresh()
        .catch((e) => tell(e.message))
        .finally(() => start(true));
    }
    const fragment = new URLSearchParams(location.hash.slice(1));
    if (
      fragment.has("error") ||
      new URLSearchParams(location.search).has("error_code")
    ) {
      tell(
        "This confirmation link is invalid or expired. Request a new email below.",
      );
    }
    function keydown(e: KeyboardEvent) {
      if (lastUser.current && (e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        query("");
        show("Search");
      }
    }
    const subscription = api?.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        recovery.current = true;
        setTimeout(() => popup("Change password"), 0);
      }
      if (event === "SIGNED_OUT") recovery.current = false;
      if (
        event === "SIGNED_OUT" ||
        (event === "SIGNED_IN" && session?.user.id !== lastUser.current)
      ) {
        pending("");
        version.current++;
        lastUser.current = session?.user.id || "";
        if (event === "SIGNED_OUT") history.replaceState(null, "", "/");
        set(empty);
        identify("");
        user("");
        select("");
        navigate("Overview");
        if (session)
          setTimeout(() => refresh().catch((e) => tell(e.message)), 0);
      }
    }).data.subscription;
    const resync = () => {
      if (api) refresh().catch((e) => tell(e.message));
    };
    window.addEventListener("focus", resync);
    window.addEventListener("keydown", keydown);
    return () => {
      subscription?.unsubscribe();
      window.removeEventListener("focus", resync);
      window.removeEventListener("keydown", keydown);
    };
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (challenge || !ready || !element) return;
    // Recovery can set the modal before the initial session refresh mounts the dialog.
    if (modal && !element.open) element.showModal();
    else if (!modal && element.open) element.close();
  }, [modal, ready, challenge]);
  const [visit, revisit] = useState(0);
  useEffect(() => {
    if (!uid || !data.workspaces.length) return;
    function restore() {
      const params = new URLSearchParams(location.search);
      const target = params.get("view") || "Overview",
        id = params.get("site");
      const s = data.sites.find((x) => x.id === id);
      const workspace =
        data.workspaces.find(
          (x) => x.id === (s?.workspace || params.get("space")),
        ) || data.workspaces[0];
      select(workspace.id);
      if (target === "Website" && s && api) {
        const module = params.get("module") || "home";
        focusSite(s.id);
        initial(
          module === "home" ||
            (["collection", "entry", "media", "form"].includes(module) &&
              (!s.modules || s.modules.includes(module))) ||
            (workspace.owner === uid &&
              (["settings", "key", "store", "setup", "integrate"].includes(
                module,
              ) ||
                (module === "sync" && ["WordPress", "Shopify"].includes(s.platform))))
            ? module
            : "home",
        );
        revisit((n) => n + 1);
        go("Website");
      } else
        go(
          navigation.includes(target) &&
            (workspace.owner === uid || !["Activity", "Team"].includes(target))
            ? target
            : "Overview",
        );
      show("");
      open(false);
      query("");
      limit("All");
    }
    if (
      !location.hash &&
      !location.search.includes("error") &&
      location.search.includes("view=")
    )
      restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [
    uid,
    data.workspaces.map((x) => x.id).join(),
    data.sites.map((x) => x.id).join(),
  ]);
  function navigate(next: string, params: Record<string, string> = {}) {
    if (uid && api && modal !== "Create workspace" && modal !== "Sign out")
      history.pushState(
        null,
        "",
        "?" +
          new URLSearchParams({ space: w?.id || "", view: next, ...params }),
      );

    go(next);
    show("");
    open(false);
    limit("All");
    query("");
    tell("");
  }
  function manage(id: string, k: string) {
    focusSite(id);
    initial(k);
    revisit((n) => n + 1);
    navigate("Website", { site: id, module: k });
  }
  useEffect(() => {
    if (ready && !account && !challenge && api && location.hash === "#get-started") {
      history.replaceState(history.state, "", location.pathname + location.search);
      popup("Create account");
    }
  }, [ready, account, challenge]);
  function popup(title: string, id = "") {
    if (title === "Create workspace" && w) choose(modeNow);
    if (title === "Workspace type") choose(modeNow);
    if (title === "Invite teammate")
      inviteRole(
        id || modeNow !== "Business owner" ? "Client admin" : "Viewer",
      );
    if (title === "Website overview" && api) {
      if (!owner) {
        location.assign("/admin/" + id);
        return;
      }
      manage(id, page === "Connections" && owner ? "sync" : "home");
      return;
    }
    pick(id);
    tell("");
    query("");
    show(title);
    open(false);
  }
  function save(next: Data, event: string) {
    if (event) next = { ...next, events: [w.id + "|" + event, ...next.events] };
    localStorage.setItem("gobase-preview", JSON.stringify(next));
    set(next);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    tell("");
    const form = new FormData(e.currentTarget),
      val = (s: string) => String(form.get(s) || "").trim(),
      action = modal || "Sign in",
      name = val("name"),
      email = val("email").toLowerCase(),
      password = String(form.get("password") || ""),
      id = crypto.randomUUID();
    try {
      let message = "";
      if (api && action === "Workspace type") {
        const r = await api
          .from("workspaces")
          .update({ mode })
          .eq("id", w.id)
          .select()
          .single();
        if (r.error) throw r.error;
      } else if (api && action === "Change role") {
        const r = await api
          .from("access")
          .update({ role: val("role") })
          .eq("id", selected)
          .select()
          .single();
        if (r.error) throw r.error;
      } else if (api && action === "Rename workspace") {
        const r = await api
          .from("workspaces")
          .update({ name })
          .eq("id", w.id)
          .select()
          .single();
        if (r.error) throw r.error;
      } else if (api && action === "Reset password") {
        const r = await api.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin,
        });
        if (r.error) throw r.error;
        message = "Check your email for a reset link.";
      } else if (api && action === "Change password") {
        if (password !== form.get("repeat"))
          throw Error("Passwords must match.");
        const r = await api.auth.updateUser({ password });
        if (r.error) throw r.error;
        message = "Password updated.";
      } else if (action === "Create workspace") {
        if (!name) throw Error("Enter a name.");
        if (api) {
          const r = await api
            .from("workspaces")
            .insert({ name, mode })
            .select()
            .single();
          if (r.error) throw r.error;
          select(r.data.id);
          history.replaceState(null, "", "/");
        } else {
          save(
            {
              ...data,
              workspaces: [...data.workspaces, { name, id, owner: uid }],
            },
            "",
          );
          select(id);
        }
        navigate("Overview");
      } else if (action === "Add website") {
        const domain = val("domain").toLowerCase(),
          platform = val("platform");
        if (
          !name ||
          domain.length > 253 ||
          !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)
        )
          throw Error("Enter a name and a domain such as example.com.");
        if (sites.some((s) => s.domain === domain))
          throw Error("This website is already registered.");
        const row = { domain, name, platform, workspace: w.id };
        if (api) {
          const r = await api.from("sites").insert(row);
          if (r.error) throw r.error;
        } else
          save(
            {
              ...data,
              sites: [
                { ...row, id, created: new Date().toISOString() },
                ...data.sites,
              ],
            },
            "Website registered · " + name,
          );
        navigate("Websites");
        message = "Website registered. No external services connected.";
      } else if (action === "Invite teammate") {
        const site = val("site");
        if (grants.some((g) => g.email === email && g.site === site))
          throw Error(
            "This address already has access or a pending invitation.",
          );
        if (api) {
          const r = await api
            .from("access")
            .insert({ site, email, role: val("role") });
          if (r.error) throw r.error;
        } else
          save(
            {
              ...data,
              access: [
                ...data.access,
                {
                  id,
                  site,
                  email,
                  member: null,
                  expires: new Date(Date.now() + 86400000).toISOString(),
                },
              ],
            },
            "Invitation created · " + email,
          );
        navigate("Team");
        message = api
          ? "Share the code privately. It expires in 24 hours."
          : "Demo invitation saved locally. No email sent.";
      } else if (action === "Revoke access") {
        if (api) {
          const r = await api.from("access").delete().eq("id", selected);
          if (r.error) throw r.error;
        } else
          save(
            { ...data, access: data.access.filter((g) => g.id !== selected) },
            "Access removed",
          );
        navigate("Team");
      } else if (api) {
        if (action === "Resend confirmation") {
          const result = await api.auth.resend({
            type: "signup",
            email,
            options: { emailRedirectTo: window.location.origin },
          });
          if (result.error) throw result.error;
          pending(email);
          message =
            "If the account is awaiting confirmation, check your inbox for a new link.";
        } else if (action === "Join website") {
          const r = await api.rpc("accept_invite", { code: val("code") });
          if (r.error) throw r.error;
          location.assign("/admin/" + r.data);
          return;
        } else if (action === "Sign out") {
          const result = await api.auth.signOut({ scope: "local" });
          if (result.error) throw result.error;
          navigate("Overview");
        } else {
          if ((await api.rpc("dashboard_maintenance")).data === true)
            throw Error("Dashboard sign-in is paused for maintenance. Please retry in 15 minutes.");
          const r =
            action === "Create account"
              ? await api.auth.signUp({
                  email,
                  password,
                  options: { emailRedirectTo: window.location.origin },
                })
              : await api.auth.signInWithPassword({ email, password });
          if (r.error) {
            if (r.error.code === "email_not_confirmed") {
              pending(email);
              throw Error(
                "Confirm your email before signing in. You can request a new link below.",
              );
            }
            throw r.error;
          }
          if (!r.data.session) {
            pending(email);
            message =
              "Check your email to confirm your account. After confirming, return here and sign in.";
          }
          show("");
        }
      }
      await refresh();
      show("");
      tell(message);
    } catch (e) {
      const err = e as Error & { status?: number };
      tell(
        err.status === 429
          ? "Too many requests. If you already received a confirmation email, use that link. Otherwise, please try again later."
          : err.message,
      );
    } finally {
      wait(false);
    }
  }
  if (challenge && api)
    return (
      <main className="portal studio">
        <Authenticator api={api} challenge done={async () => {
          await refresh();
        }} />
      </main>
    );
  const action = (title: string, icon?: React.ReactNode) => (
    <button
      className={title === "Add website" ? "primary" : ""}
      onClick={() => popup(title)}
    >
      {icon}
      {title}
    </button>
  );
  const login = (
    <>
      <label>
        Email
        <input required type="email" name="email" />
      </label>
      <label>
        Password
        <input
          required
          type="password"
          name="password"
          minLength={modal === "Create account" ? 12 : 1}
          autoComplete={
            modal === "Create account" ? "new-password" : "current-password"
          }
        />
      </label>
    </>
  );
  const alerts = notice && (
    <div role="status">
      {notice}
      <button type="button" aria-label="Dismiss" onClick={() => tell("")}>
        <X />
      </button>
    </div>
  );
  const match = (s: Site) =>
    (s.name + " " + (s.client || "") + " " + s.domain)
      .toLowerCase()
      .includes(search.toLowerCase());
  const matches = (page === "Connections" ? connections : sites).filter(
    (s) =>
      match(s) &&
      (filter === "All" ||
        filter === s.platform ||
        filter === (s.status || "Registered")),
  );
  const directory = (
    <section className="portfolio">
      <div className="heading">
        <h2>
          {page === "Connections" ? "Connections" : "Websites"}{" "}
          <small>{matches.length}</small>
        </h2>
        <button onClick={() => popup("Filter")}>
          <SlidersHorizontal />
          {filter === "All" ? "Filter" : filter}
        </button>
      </div>
      <div className="row labels">
        <span>Website</span>
        <span>Platform</span>
        <span>Status</span>
        <span>Last activity</span>
      </div>
      {matches.map((s, i) => (
        <div className="row" key={s.id}>
          <button onClick={() => popup("Website overview", s.id)}>
            <b className={"logo c" + (i % 5)}>
              {["◩", "✿", "◭", "○", "∿"][i % 5]}
            </b>
            <span>
              {s.name}
              <small>
                {s.client ? s.client + " · " : ""}
                {s.domain}
              </small>
            </span>
          </button>
          <span>{s.platform}</span>
          <span>
            <button
              className={
                "tag " +
                (s.status === "Sync failed"
                  ? "warn"
                  : !s.status ||
                      ["Registered", "Disconnected"].includes(s.status)
                    ? "neutral"
                    : "")
              }
              onClick={() => popup("Website overview", s.id)}
            >
              ● {s.status || "Registered"}
            </button>
          </span>
          <span>
            {seed ? s.created : new Date(s.created).toLocaleDateString()}
          </span>
          <button
            aria-label={"Options for " + s.name}
            onClick={() => popup("Website options", s.id)}
          >
            <Ellipsis />
          </button>
        </div>
      ))}
      {!matches.length && (
        <p>
          {sites.length
            ? "No matching websites."
            : "No websites yet. Add a website to get started."}
        </p>
      )}
    </section>
  );
  const activity = (
    <section className="activity">
      <h2>Recent activity</h2>
      {!events.length && <p>No activity yet.</p>}
      {events.slice(0, page === "Overview" ? 4 : 100).map((s, i) => {
        const Icon = [Globe, Link2, Users, Upload][i % 4];
        return (
          <button key={i} onClick={() => popup("Event details", s)}>
            <i className={"c" + (i % 4)}>
              <Icon />
            </i>
            <span>
              {s.split(" · ")[0]}
              <small>{s.split(" · ").slice(1).join(" · ")}</small>
            </span>
          </button>
        );
      })}
      {page === "Overview" && (
        <button className="link" onClick={() => navigate("Activity")}>
          View all activity <ArrowRight />
        </button>
      )}
    </section>
  );
  const stats = [
    [
      "Total websites",
      sites.length,
      sites.length - connections.length + " GoBase · " + connections.length + " external",
      "Websites",
    ],
    [
      "Connections",
      connections.length,
      warning
        ? connections.filter((s) => s.status === "Sync failed").length +
          " need attention"
        : connections.length + " external websites",
      "Connections",
    ],
    [
      "Team members",
      seed
        ? 8
        : 1 + new Set(grants.filter((g) => g.member).map((g) => g.member)).size,
      grants.filter((g) => !g.member && Date.parse(g.expires) > Date.now())
        .length + " invitations pending",
      "Team",
    ],
    [
      "Form submissions",
      seed ? 248 : sites.reduce((a, s) => a + (counts[s.id] || 0), 0),
      "Last 7 days",
      "Form submissions",
    ],
  ] as const;
  return (
    <div className={slim ? "slim" : ""}>
      {!account ? (
        <Landing mode={mode} choose={choose} onCreate={() => popup("Create account")}>
          <form className="login" onSubmit={submit}>
            <h2>Welcome back</h2>
            <p>Sign in to manage your websites.</p>
            {login}
            <button className="primary" disabled={busy}>
              Sign in
            </button>
            <button type="button" onClick={() => popup("Create account")}>
              Create account
            </button>
            {api && (
              <button type="button" onClick={() => popup("Reset password")}>
                Forgot password?
              </button>
            )}
            {!modal && alerts}
            {(requiresConfirmation || pendingEmail) && (
              <button
                type="button"
                className="link"
                onClick={() => popup("Resend confirmation")}
              >
                Resend confirmation
              </button>
            )}
          </form>
        </Landing>
      ) : (
        <>
          {drawer && (
            <button
              className="backdrop"
              aria-label="Close navigation"
              onClick={() => open(false)}
            />
          )}
          <aside className={drawer ? "opened" : ""}>
            <div className="brand">
              <span>GoBase</span>
              <button
                aria-label="Toggle sidebar"
                onClick={() => {
                  if (drawer) open(false);
                  else collapse(!slim);
                }}
              >
                <PanelLeft />
              </button>
            </div>
            <button
              className="switch"
              title="Workspaces"
              onClick={() => popup("Workspaces")}
            >
              <b>{w?.name[0] || "+"}</b>
              <span>
                {w?.name || "New workspace"}
                <small>Workspace</small>
              </span>
              <ChevronsUpDown />
            </button>
            <h4>Workspace</h4>
            {navigation.map((n, i) => {
              let Icon = icons[i];
              return (
                (owner || !["Team", "Activity"].includes(n)) && (
                  <button
                    title={n}
                    className={
                      page === n || (page === "Website" && n === "Websites")
                        ? "active"
                        : ""
                    }
                    key={n}
                    onClick={() => navigate(n)}
                  >
                    <Icon />
                    <span>{n}</span>
                    {i === 2 && warning && <em />}
                  </button>
                )
              );
            })}
            {sites.length > 0 && <h4>Quick access</h4>}
            {sites.slice(0, 3).map((s, i) => (
              <button
                key={s.id}
                title={s.name}
                onClick={() => popup("Website overview", s.id)}
              >
                <em className={"c" + i} />
                <span>{s.name}</span>
              </button>
            ))}
            <div className="decoration" />
            <button title="Help center" onClick={() => popup("Help center")}>
              <CircleHelp />
              <span>Help center</span>
            </button>
            <button
              className="profile"
              title="Account"
              onClick={() => popup("Account")}
            >
              <b>{api ? account.slice(0, 2).toUpperCase() : "OJ"}</b>
              <span>
                {account}
                <small>{owner ? "Workspace owner" : "Member"}</small>
              </span>
              <ChevronsUpDown />
            </button>
          </aside>
          <div className="shell">
            <header>
              <button
                className="hamb"
                aria-label="Menu"
                onClick={() => open(true)}
              >
                <Menu />
              </button>
              <button onClick={() => popup("Workspaces")}>
                {w?.name || "GoBase"}
              </button>
              <ChevronRight />
              <strong>{page}</strong>
              <button
                className="search"
                aria-label="Search"
                onClick={() => popup("Search")}
              >
                <Search />
                <span>Search websites…</span>
                <kbd>⌘ K</kbd>
              </button>
              <button
                aria-label="Notifications"
                onClick={() => popup("Notifications")}
              >
                <Bell />
              </button>
              {!api && <small>Demo</small>}
            </header>
            <main>
              {!modal && alerts}
              {!w ? (
                <section>
                  <h1>Welcome to GoBase</h1>
                  <p>
                    Create a workspace to register your first website, or join a
                    website with an invitation code.
                  </p>
                  {api && <ModePicker value={mode} onSelect={choose} />}
                  {api && <SetupGuide mode={mode} />}
                  {action("Create workspace")}
                  {api && action("Join website")}
                </section>
              ) : (
                <>
                  {page === "Website" && current && api ? (
                    <>
                      <button
                        className="link"
                        onClick={() => navigate("Websites")}
                      >
                        ← Websites
                      </button>
                      <Modules
                        key={current.id + tab + visit}
                        api={api}
                        site={current}
                        owner={owner}
                        start={tab}
                        refresh={refresh}
                        invite={() => popup("Invite teammate", current.id)}
                      />
                    </>
                  ) : page === "Overview" ? (
                    <>
                      <div className="hero">
                        <Orbit />
                        <h1>
                          {modeNow === "Agency"
                            ? "Agency overview"
                            : modeNow === "Developer"
                              ? "Developer overview"
                              : "Workspace overview"}
                        </h1>
                        <p>
                          {seed
                            ? sites.length +
                              " websites · Bloom Journal needs attention."
                            : sites.length +
                              " registered websites in " +
                              w.name}
                        </p>
                        {owner && (
                          <div className="actions">
                            {action("Add website", <Plus />)}
                            {api && modeNow === "Agency" && (
                              <button onClick={() => popup("Create workspace")}>
                                New client workspace
                              </button>
                            )}
                            {sites.length > 0 &&
                              action("Invite teammate", <UserPlus />)}
                          </div>
                        )}
                      </div>
                      {api && owner && (
                        <div className="starter">
                          <strong>{modeNow}</strong>
                          {!sites.length ? (
                            <span>
                              {modeNow === "Business owner"
                                ? "Register your website to start managing products and content."
                                : "Register your first client site, connect its frontend and invite the client."}
                            </span>
                          ) : modeNow === "Business owner" ? (
                            <button onClick={() => manage(sites[0].id, "home")}>
                              Manage {sites[0].name} <ArrowRight />
                            </button>
                          ) : (
                            <button onClick={() => navigate("Websites")}>
                              Client websites <ArrowRight />
                            </button>
                          )}
                          {sites.length > 0 && (
                            <button onClick={() => popup("Integration center")}>
                              Integrations
                            </button>
                          )}
                          <button onClick={() => popup("Workspace type")}>
                            Change type
                          </button>
                        </div>
                      )}
                      <div className="stats">
                        {stats.map(([t, n, desc, target], i) => {
                          let Icon = [Globe, Link2, Users, PanelsTopLeft][i];
                          if (i >= 2 && !owner) return null;
                          return (
                            <button
                              key={t}
                              onClick={() =>
                                i === 3 ? popup(target) : navigate(target)
                              }
                            >
                              <div>
                                <i className={"c" + i}>
                                  <Icon />
                                </i>
                                {t}
                              </div>
                              <strong>{n}</strong>
                              <small>{desc}</small>
                              {seed && (
                                <div className={"viz v" + i}>
                                  {i === 2
                                    ? ["AB", "JK", "TN"].map((x) => (
                                        <b key={x}>{x}</b>
                                      ))
                                    : (i === 3
                                        ? [18, 26, 21, 35, 28, 42, 49]
                                        : i === 1
                                          ? [7, 7]
                                          : [7, 7, 7, 7, 7]
                                      ).map((h, j) => (
                                        <u key={j} style={{ height: h }} />
                                      ))}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <div className="columns">
                        {directory}
                        <div>
                          {warning && (
                            <section className="alert">
                              <h2>
                                <i className="warn">
                                  <TriangleAlert />
                                </i>
                                Needs attention
                              </h2>
                              <p>
                                {warning.name} couldn’t sync. Check your
                                WordPress connection.
                              </p>
                              <button
                                className="link"
                                onClick={() =>
                                  popup("Website overview", warning.id)
                                }
                              >
                                Review connection <ArrowRight />
                              </button>
                            </section>
                          )}
                          {owner && activity}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="heading">
                        <h1>{page}</h1>
                        {owner &&
                          ["Websites", "Connections"].includes(page) &&
                          action("Add website", <Plus />)}
                        {owner &&
                          page === "Team" &&
                          sites.length > 0 &&
                          action("Invite teammate", <UserPlus />)}
                      </div>
                      {["Websites", "Connections"].includes(page) && directory}
                      {page === "Activity" && owner && activity}
                      {page === "Settings" && (
                        <section>
                          <h2>{w.name}</h2>
                          <p>
                            {owner ? "Owner" : "Website viewer"} ·{" "}
                            {sites.length} visible websites
                          </p>
                          {owner && api && action("Workspace type")}
                          {owner && api && action("Rename workspace")}
                          {action("Workspaces")}
                          {action("Account")}
                        </section>
                      )}
                      {page === "Team" && owner && (
                        <section>
                          <h2>Website access</h2>
                          <p>{account} · Owner</p>
                          {seed && <p>7 sample teammates · Preview only</p>}
                          {!grants.length && <p>No invitations yet.</p>}
                          {grants.map((g) => (
                            <article key={g.id}>
                              {g.email} ·{" "}
                              {sites.find((s) => s.id === g.site)?.name} ·{" "}
                              {g.role || "Viewer"} ·{" "}
                              {g.member
                                ? "Active"
                                : Date.parse(g.expires) < Date.now()
                                  ? "Expired"
                                  : "Pending"}
                              {!g.member && api && (
                                <p>
                                  Private invitation code <code>{g.id}</code>
                                  <CopyText
                                    label="Copy private invite"
                                    text={
                                      location.origin +
                                      "/admin/" +
                                      g.site +
                                      "#join=" +
                                      g.id
                                    }
                                  />
                                </p>
                              )}
                              {api && (
                                <>
                                  <CopyText
                                    label="Copy admin URL"
                                    text={location.origin + "/admin/" + g.site}
                                  />
                                  <button
                                    onClick={() => popup("Change role", g.id)}
                                  >
                                    Change role
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => popup("Revoke access", g.id)}
                              >
                                Revoke
                              </button>
                            </article>
                          ))}
                        </section>
                      )}
                    </>
                  )}
                </>
              )}
            </main>
          </div>
        </>
      )}
      <dialog
        className={api && modal === "Add website" ? "wizard" : ""}
        ref={dialog}
        onCancel={() => show("")}
      >
        <div className="heading">
          <h2>{modal}</h2>
          <button aria-label="Close" onClick={() => show("")}>
            <X />
          </button>
        </div>
        {modal && alerts}
        {modal === "Integration center" &&
          owner &&
          sites.map((s) => (
            <button key={s.id} onClick={() => manage(s.id, "integrate")}>
              {s.name} · {s.domain}
            </button>
          ))}
        {api && modal === "Add website" && (
          <Setup
            api={api}
            managed={modeNow !== "Business owner"}
            workspace={w.id}
            wordpress={page === "Connections"}
            done={async (id) => {
              await refresh();
              manage(id, "home");
            }}
          />
        )}
        {!(api && modal === "Add website") &&
          [
            "Add website",
            "Invite teammate",
            "Create workspace",
            "Create account",
            "Resend confirmation",
            "Join website",
            "Sign out",
            "Revoke access",
            "Workspace type",
            "Change role",
            "Rename workspace",
            "Change password",
            "Reset password",
          ].includes(modal) && (
            <form key={modal} onSubmit={submit}>
              {modal === "Change role" && (
                <RolePicker
                  initial={grants.find((g) => g.id === selected)?.role}
                />
              )}
              {api &&
                ["Workspace type", "Create workspace"].includes(modal) && (
                  <ModePicker value={mode} onSelect={choose} />
                )}
              {modal === "Rename workspace" && (
                <label>
                  Workspace name
                  <input
                    name="name"
                    required
                    maxLength={64}
                    defaultValue={w.name}
                  />
                </label>
              )}
              {modal === "Reset password" && (
                <label>
                  Email
                  <input type="email" name="email" required />
                </label>
              )}
              {modal === "Change password" && (
                <>
                  <label>
                    New password
                    <input
                      type="password"
                      name="password"
                      required
                      minLength={12}
                    />
                  </label>
                  <label>
                    Repeat password
                    <input
                      type="password"
                      name="repeat"
                      required
                      minLength={12}
                    />
                  </label>
                </>
              )}
              {modal === "Create account" && (
                <>
                  <p>Use at least 12 characters for your password.</p>
                  {login}
                </>
              )}
              {modal === "Resend confirmation" && (
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    defaultValue={pendingEmail}
                    required
                  />
                </label>
              )}
              {["Create workspace", "Add website"].includes(modal) && (
                <label>
                  Name
                  <input name="name" maxLength={64} required />
                </label>
              )}
              {modal === "Add website" && (
                <>
                  <label>
                    Domain
                    <input name="domain" placeholder="example.com" required />
                  </label>
                  <label>
                    Platform
                    <select
                      name="platform"
                      defaultValue={
                        page === "Connections" ? "WordPress" : "GoBase"
                      }
                    >
                      <option>GoBase</option>
                      <option>WordPress</option>
                    </select>
                  </label>
                  <p>
                    Register your domain here. Connect WordPress from the
                    website after registration.
                  </p>
                </>
              )}
              {modal === "Invite teammate" && (
                <>
                  <label>
                    Email
                    <input name="email" type="email" required />
                  </label>
                  <label>
                    Website
                    <select name="site" defaultValue={selected}>
                      {sites.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {api && <RolePicker initial={invited} />}
                  <p>
                    Website-specific access.{" "}
                    {api
                      ? "Share a one-time code privately."
                      : "Demo only. Use a fictional address."}
                  </p>
                </>
              )}
              {modal === "Join website" && (
                <label>
                  Invitation code
                  <input required name="code" />
                </label>
              )}
              {modal === "Revoke access" && (
                <p>Remove this viewer or pending invitation?</p>
              )}
              <button className="primary" disabled={busy}>
                {modal}
              </button>
            </form>
          )}
        {modal === "Workspaces" && (
          <>
            {data.workspaces.map((x) => (
              <button
                key={x.id}
                onClick={() => {
                  select(x.id);
                  navigate("Overview", { space: x.id });
                }}
              >
                {x.name}
                {w?.id === x.id && <Check />}
              </button>
            ))}
            {action("Create workspace")}
            {api && action("Join website")}
          </>
        )}
        {modal === "Account" && (
          <>
            <p>{account}</p>
            <PublicLinks />
            {api && <Authenticator api={api} />}
            {api && <Privacy key={uid} api={api} />}
            {api && action("Change password")}
            {api ? (
              action("Sign out")
            ) : (
              <button
                onClick={() => {
                  localStorage.removeItem("gobase-preview");
                  location.reload();
                }}
              >
                Reset local demo
              </button>
            )}
          </>
        )}
        {modal === "Help center" && (
          <p>
            Register websites from Overview. Use Team to grant or revoke viewer
            access.{" "}
            {api
              ? "Accept invitations under Workspaces."
              : "This preview saves demo changes in this browser only."}
          </p>
        )}
        {modal === "Filter" &&
          (seed
            ? [
                "All",
                "GoBase",
                "WordPress",
                "Sync failed",
                "Registered",
                "Ready",
                "Connected",
              ]
            : Array.from(
                new Set([
                  "All",
                  ...(page === "Connections" ? [] : ["GoBase", "WordPress", "Shopify"]),
                  ...(page === "Connections" ? connections : sites).map(
                    (s) => s.status || "Registered",
                  ),
                ]),
              )
          ).map((f) => (
            <button
              key={f}
              onClick={() => {
                limit(f);
                show("");
              }}
            >
              {f}
              {filter === f && <Check />}
            </button>
          ))}
        {modal === "Search" && (
          <>
            <input
              autoFocus
              placeholder="Find a website or section"
              value={search}
              onChange={(e) => query(e.target.value)}
            />
            {sites.filter(match).map((s) => (
              <button
                key={s.id}
                onClick={() => popup("Website overview", s.id)}
              >
                {s.name}
              </button>
            ))}
            {navigation
              .filter(
                (t) =>
                  t.toLowerCase().includes(search.toLowerCase()) &&
                  (owner || !["Team", "Activity"].includes(t)),
              )
              .map((n) => (
                <button key={n} onClick={() => navigate(n)}>
                  {n}
                </button>
              ))}
          </>
        )}
        {site && modal.startsWith("Website") && (
          <>
            <h3>{site.name}</h3>
            <p>
              {site.domain} · {site.platform}
            </p>
            {api && (
              <>
                <button onClick={() => manage(site.id, "home")}>
                  Manage website
                </button>
                {owner && (
                  <button onClick={() => manage(site.id, "settings")}>
                    Edit website
                  </button>
                )}
              </>
            )}
            <p>{site.status || "Registered only · Domain unverified"}</p>
            {seed && site === warning && (
              <p>
                Demo sync failed. No real WordPress connection is configured.
              </p>
            )}
            {owner && api && (
              <>
                <button onClick={() => manage(site.id, "integrate")}>
                  Integrations
                </button>
                <CopyText
                  text={location.origin + "/admin/" + site.id}
                  label="Copy admin URL"
                />
              </>
            )}
            {owner && (
              <button onClick={() => popup("Invite teammate", site.id)}>
                Invite teammate
              </button>
            )}
            <button onClick={() => navigate("Websites")}>
              Website directory
            </button>
          </>
        )}
        {modal === "Notifications" &&
          (warning ? (
            <button onClick={() => popup("Website overview", warning.id)}>
              Review {warning.name} sync
            </button>
          ) : owner && events.length ? (
            <>
              {events.slice(0, 4).map((s, i) => (
                <button key={i} onClick={() => popup("Event details", s)}>
                  {s}
                </button>
              ))}
              <button onClick={() => navigate("Activity")}>
                View activity
              </button>
            </>
          ) : (
            <p>No alerts.</p>
          ))}
        {modal === "Event details" && <p>{selected}</p>}
        {modal === "Form submissions" &&
          (seed ? (
            <p>248 sample submissions over seven days.</p>
          ) : (
            <>
              <p>
                Last 7 days · Select a website to review forms by environment.
              </p>
              {sites.map((s) => (
                <button key={s.id} onClick={() => manage(s.id, "form")}>
                  {s.name} · {counts[s.id] || 0}
                </button>
              ))}
              {!sites.length && action("Add website")}
            </>
          ))}
      </dialog>
    </div>
  );
}
