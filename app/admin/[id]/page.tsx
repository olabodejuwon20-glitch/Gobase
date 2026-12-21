"use client";
import { PublicLinks } from "../../public-links";
import { Privacy } from "../../privacy";
import { Authenticator, needsCode } from "../../mfa";
import { use, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import Modules from "../../modules";
import type { SetupSite } from "../../setup";
const api = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    )
  : null;
export default function Portal({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [email, setEmail] = useState(""),
    [site, open] = useState<SetupSite>(),
    [role, setRole] = useState(""),
    [ready, start] = useState(false),
    [busy, wait] = useState(false),
    [error, say] = useState(""),
    [register, signup] = useState(false),
    [code, setCode] = useState(""),
    [tab, setTab] = useState("home");
  const [challenge, challengeUser] = useState(false);
  async function refresh() {
    if (!api) throw Error("Connect Supabase first.");
    const {
      data: { session },
    } = await api.auth.getSession();
    setEmail(session?.user.email || "");
    const required = !!session && await needsCode(api);
    challengeUser(required);
    if (!session || required) {
      open(undefined);
      return;
    }
    const r = await api.from("sites").select("*").eq("id", id).maybeSingle();
    if (r.error) throw r.error;
    if (!r.data) {
      open(undefined);
      return;
    }
    const g = await api
      .from("access")
      .select("role")
      .eq("site", id)
      .eq("member", session.user.id)
      .maybeSingle();
    if (g.error) throw g.error;
    const w = await api
      .from("workspaces")
      .select("owner")
      .eq("id", r.data.workspace)
      .single();
    if (w.error) throw w.error;
    setRole(
      w.data.owner === session.user.id
        ? "Client admin"
        : g.data?.role || "Viewer",
    );
    open(r.data);
  }
  useEffect(() => {
    const sync = () =>
      refresh()
        .catch((e) => {
          open(undefined);
          say(e.message);
        })
        .finally(() => start(true));
    const route = () =>
      setTab(new URLSearchParams(location.search).get("module") || "home");
    const invite = new URLSearchParams(location.hash.slice(1)).get("join");
    if (invite) {
      setCode(invite);
      history.replaceState(null, "", location.pathname);
    }
    route();
    sync();
    window.addEventListener("focus", sync);
    window.addEventListener("popstate", route);
    const timer = setInterval(sync, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", sync);
      window.removeEventListener("popstate", route);
    };
  }, [id]);
  async function run(fn: () => Promise<void>) {
    wait(true);
    say("");
    try {
      await fn();
      await refresh();
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  if (challenge && api) return <main className="portal studio"><Authenticator api={api} challenge done={() => run(async()=>{})} /></main>;
  if (!ready) return <main>Opening website…</main>;
  return (
    <main className="portal studio">
      <div className="portalHead">
        <strong>
          GoBase <small>Website admin</small>
        </strong>
        {email && (
          <>
            <Authenticator api={api!} />
            <span>
              {email}
              <small>{site ? role : "Invitation required"}</small>
            </span>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await api!.auth.signOut({ scope: "local" });
                  if (r.error) throw r.error;
                  setCode("");
                  signup(false);
                  open(undefined);
                })
              }
            >
              Sign out
            </button>
          </>
        )}
      </div>
      {email && api && <Privacy key={email} api={api} />}
      {error && <p role="alert">{error}</p>}
      {site && api ? (
        <Modules
          key={site.id + role + tab}
          api={api}
          site={site}
          owner={false}
          role={role}
          start={tab}
          refresh={refresh}
          invite={() => {}}
        />
      ) : (
        <section className="accessCard">
          <h1>
            {email
              ? "Join this website"
              : register
                ? "Create your login"
                : "Website sign in"}
          </h1>
          <p>
            {email
              ? "Enter the private invitation code shared by the website owner."
              : "Use the email address your invitation was sent to."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(async () => {
                if (!api) throw Error("Supabase unavailable");
                if (email) {
                  const { data, error } = await api.rpc("accept_invite", {
                    code: code.trim(),
                  });
                  if (error)
                    throw Error(
                      "This code is invalid, expired or for a different email address.",
                    );
                  setCode("");
                  if (data !== id) {
                    location.assign("/admin/" + data);
                    return;
                  }
                } else {
                  const credentials = {
                    email: String(f.get("email")).trim(),
                    password: String(f.get("password")),
                  };
                  if ((await api.rpc("dashboard_maintenance")).data === true)
                    throw Error("Dashboard sign-in is paused for maintenance. Please retry in 15 minutes.");
                  const r = register
                    ? await api.auth.signUp({
                        ...credentials,
                        options: {
                          emailRedirectTo: location.origin + "/admin/" + id,
                        },
                      })
                    : await api.auth.signInWithPassword(credentials);
                  if (r.error) throw r.error;
                  if (!r.data.session)
                    say(
                      "Check your email to finish registration, then sign in here.",
                    );
                }
              });
            }}
          >
            {email ? (
              <label>
                Invitation code
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
            ) : (
              <>
                <label>
                  Email
                  <input name="email" type="email" required />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    name="password"
                    autoComplete={
                      register ? "new-password" : "current-password"
                    }
                    required
                    minLength={register ? 12 : 1}
                  />
                </label>
                {register && <small>Use at least 12 characters.</small>}
              </>
            )}
            <button disabled={busy} className="primary">
              {email
                ? "Accept invitation"
                : register
                  ? "Create account"
                  : "Sign in"}
            </button>
            {!email && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    signup(!register);
                    say("");
                  }}
                >
                  {register ? "Already registered? Sign in" : "Create account"}
                </button>
                <a href="/">GoBase sign in and password recovery</a>
              </>
            )}
          </form>
        </section>
      )}
      <PublicLinks />
    </main>
  );
}
