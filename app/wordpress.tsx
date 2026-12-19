import { useEffect, useRef, useState, type FormEvent } from "react";

type Resource = "posts" | "pages";
type Entry = {
  id: number;
  status: string;
  modified_gmt: string;
  title: { raw: string };
  content: { raw: string };
};
type Account = { id: number; capabilities: Record<string, boolean> };
type Health =
  | "Disconnected"
  | "Checking"
  | "Connected"
  | "Needs attention"
  | "Access expired";

class WordPressError extends Error {
  constructor(readonly status: number) {
    super(
      status === 401
        ? "WordPress rejected the application password."
        : status === 403
          ? "This account does not have permission for that operation."
          : "WordPress returned HTTP " + status + ".",
    );
  }
}

export default function Connector({
  domain,
  history,
  log,
}: {
  domain: string;
  history: string[];
  log: (title: string) => Promise<void>;
}) {
  const auth = useRef("");
  const pending = useRef<AbortController | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [health, setHealth] = useState<Health>("Disconnected");
  const [checkedAt, checked] = useState<Date>();
  const [syncAt, synced] = useState<Date>();
  const [list, show] = useState<Entry[]>([]);
  const [type, choose] = useState<Resource>("posts");
  const [page, go] = useState(1);
  const [total, count] = useState(1);
  const [item, edit] = useState<Entry>();
  const [message, say] = useState("");
  const [busy, wait] = useState(false);

  useEffect(
    () => () => {
      pending.current?.abort();
      auth.current = "";
    },
    [],
  );

  function clearSession() {
    auth.current = "";
    setAccount(null);
    edit(undefined);
    show([]);
    go(1);
    count(1);
    synced(undefined);
  }

  async function request<T>(
    path: string,
    signal: AbortSignal,
    options: { method?: "POST" | "DELETE"; body?: object } = {},
  ) {
    // The site registry stores a bare domain. Reject credentials, paths and ports.
    const origin = new URL("https://" + domain);
    if (
      origin.hostname !== domain ||
      origin.origin !== origin.href.slice(0, -1)
    ) {
      throw Error("Use the registered WordPress hostname.");
    }
    const response = await fetch(new URL("/wp-json/wp/v2/" + path, origin), {
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      method: options.method ?? "GET",
      headers: {
        Authorization: auth.current,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    if (!response.ok) throw new WordPressError(response.status);
    return {
      data: (await response.json()) as T,
      pages: Number(response.headers.get("X-WP-TotalPages")) || 1,
    };
  }

  async function act(fn: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return;
    const control = new AbortController();
    pending.current = control;
    wait(true);
    say("");
    try {
      await fn(control.signal);
    } catch (error) {
      if (control.signal.aborted) return;
      if (error instanceof WordPressError && error.status === 401) {
        clearSession();
        setHealth("Access expired");
        checked(new Date());
      } else if (
        (error instanceof WordPressError &&
          (error.status === 429 || error.status >= 500)) ||
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === "TimeoutError")
      ) {
        setHealth("Needs attention");
        checked(new Date());
      }
      say(
        error instanceof TypeError
          ? "Could not reach WordPress. Check HTTPS and whether the host allows requests from GoBase."
          : (error as Error).message,
      );
      void log("WordPress request failed").catch(() => {});
    } finally {
      pending.current = null;
      if (!control.signal.aborted) wait(false);
    }
  }

  async function verify(signal: AbortSignal) {
    try {
      const { data } = await request<Account>("users/me?context=edit", signal);
      if (!Number.isInteger(data.id) || !data.capabilities)
        throw Error("WordPress did not return account capabilities.");
      checked(new Date());
      setAccount(data);
      setHealth("Connected");
      say("WordPress connection verified.");
      void log("WordPress connection verified").catch(() => {});
    } catch (error) {
      checked(new Date());
      setHealth("Needs attention");
      throw error;
    }
  }

  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    event.currentTarget.reset();
    void act(async (signal) => {
      const credential =
        String(values.get("user")).trim() +
        ":" +
        String(values.get("app")).replace(/\s/g, "");
      auth.current =
        "Basic " +
        btoa(String.fromCharCode(...new TextEncoder().encode(credential)));
      setHealth("Checking");
      try {
        await verify(signal);
      } catch (error) {
        clearSession();
        throw error;
      }
    });
  }

  function read(resource: Resource, number: number) {
    void act(async (signal) => {
      const { data, pages } = await request<Entry[]>(
        resource + "?context=edit&status=any&per_page=10&page=" + number,
        signal,
      );
      if (!Array.isArray(data))
        throw Error("WordPress did not return a content list.");
      choose(resource);
      go(number);
      count(pages);
      show(data);
      edit(undefined);
      synced(new Date());
      setHealth("Connected");
      say(data.length ? "Loaded from WordPress." : "No results.");
      void log("Read WordPress " + resource).catch(() => {});
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!item || !account?.capabilities["edit_" + type]) return;
    const fields = new FormData(event.currentTarget);
    if (!confirm("Save these changes to " + domain + "?")) return;
    void act(async (signal) => {
      const path = type + "/" + item.id + "?context=edit";
      const { data: current } = await request<Entry>(path, signal);
      if (
        current.modified_gmt !== item.modified_gmt ||
        current.title.raw !== item.title.raw ||
        current.content.raw !== item.content.raw
      ) {
        throw Error("This item changed in WordPress. Reload it before saving.");
      }
      const { data: result } = await request<Entry>(path, signal, {
        method: "POST",
        body: { title: fields.get("title"), content: fields.get("body") },
      });
      if (
        result.id !== item.id ||
        typeof result.title?.raw !== "string" ||
        typeof result.content?.raw !== "string"
      ) {
        throw Error(
          "WordPress did not confirm the saved item. Reload it to check.",
        );
      }
      show((old) =>
        old.map((entry) => (entry.id === result.id ? result : entry)),
      );
      edit(undefined);
      synced(new Date());
      setHealth("Connected");
      say("Saved to WordPress.");
      void log("Updated WordPress " + type + " #" + result.id).catch(() => {});
    });
  }

  function disconnect() {
    if (
      !account ||
      !confirm(
        "Disconnect this site and revoke the application password used by GoBase?",
      )
    )
      return;
    void act(async (signal) => {
      let revoked = false;
      try {
        const { data: credential } = await request<{ uuid: string }>(
          "users/" + account.id + "/application-passwords/introspect",
          signal,
        );
        if (!/^[a-f\d-]{36}$/i.test(credential.uuid))
          throw Error("Invalid application password identifier.");
        const { data } = await request<{ deleted: boolean }>(
          "users/" + account.id + "/application-passwords/" + credential.uuid,
          signal,
          { method: "DELETE" },
        );
        revoked = data.deleted === true;
      } catch {
        if (signal.aborted) return;
      }
      clearSession();
      setHealth("Disconnected");
      say(
        revoked
          ? "Disconnected. The application password was revoked in WordPress."
          : "Disconnected from GoBase. Revoke the application password under Users → Profile in WordPress.",
      );
      void log(
        revoked
          ? "Disconnected WordPress and revoked application password"
          : "Disconnected WordPress locally",
      ).catch(() => {});
    });
  }

  return (
    <section>
      <h2>WordPress · {domain}</h2>
      <p>Production · {health}</p>
      {checkedAt && <p>Last connection check · {checkedAt.toLocaleString()}</p>}
      {syncAt && (
        <p>Last successful content operation · {syncAt.toLocaleString()}</p>
      )}
      {!account ? (
        <form onSubmit={connect}>
          <label>
            Username
            <input name="user" autoComplete="username" required />
          </label>
          <label>
            Application password
            <input type="password" name="app" autoComplete="off" required />
          </label>
          <small>
            Create a revocable application password in WordPress. The connection
            lasts while this tab is open. The host must allow HTTPS REST
            requests from GoBase.
          </small>
          <button disabled={busy} className="primary">
            Test connection
          </button>
        </form>
      ) : (
        <>
          {(["posts", "pages"] as const).map((resource) => (
            <button
              key={resource}
              disabled={busy}
              onClick={() => read(resource, 1)}
            >
              Load {resource} ·{" "}
              {account.capabilities["edit_" + resource]
                ? "Edit capability"
                : "Limited"}
            </button>
          ))}
          <button disabled={busy} onClick={() => void act(verify)}>
            Check connection
          </button>
          <button disabled={busy} onClick={disconnect}>
            Disconnect
          </button>
          {list.map((entry) => (
            <div key={entry.id} className="itemLine">
              {entry.title.raw} · {entry.status}
              <button disabled={busy} onClick={() => edit(entry)}>
                Review
              </button>
            </div>
          ))}
          {!!list.length && (
            <div>
              <button
                disabled={busy || page <= 1}
                onClick={() => read(type, page - 1)}
              >
                Previous
              </button>
              {page} / {total}
              <button
                disabled={busy || page >= total}
                onClick={() => read(type, page + 1)}
              >
                Next
              </button>
            </div>
          )}
          {item && (
            <form key={type + item.id} onSubmit={save}>
              <label>
                Title
                <input
                  name="title"
                  defaultValue={item.title.raw}
                  readOnly={!account.capabilities["edit_" + type]}
                />
              </label>
              <label>
                Content
                <textarea
                  name="body"
                  defaultValue={item.content.raw}
                  readOnly={!account.capabilities["edit_" + type]}
                />
              </label>
              {account.capabilities["edit_" + type] && (
                <button className="primary" disabled={busy}>
                  Save to WordPress
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => edit(undefined)}
              >
                Cancel
              </button>
            </form>
          )}
        </>
      )}
      <p role="status">{message}</p>
      <h3>Connection history</h3>
      {history.slice(0, 10).map((entry, index) => (
        <p key={index}>{entry}</p>
      ))}
    </section>
  );
}
