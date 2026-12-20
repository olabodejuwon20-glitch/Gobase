import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export async function probe(
  url,
  headers,
  request = fetch,
  checkDashboard = false,
) {
  try {
    const response = await request(url, {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    await response.body?.cancel();
    if (response.ok && checkDashboard) {
      const policy = response.headers.get("content-security-policy") || "";
      if (
        !/(?:^|;)\s*frame-ancestors\s+'none'\s*(?:;|$)/i.test(policy) ||
        response.headers.get("referrer-policy") !== "no-referrer" ||
        response.headers.get("x-content-type-options") !== "nosniff"
      ) {
        return { ok: false, detail: "dashboard security headers missing" };
      }
    }
    return { ok: response.ok, detail: "HTTP " + response.status };
  } catch (error) {
    return {
      ok: false,
      detail: error.name === "TimeoutError" ? "timeout" : "connection error",
    };
  }
}

export async function checkTwice(check, pause, alert) {
  const first = await check();
  if (first.ok) return "healthy";
  await pause();
  const second = await check();
  if (second.ok) return "recovered";
  await alert([first.detail, second.detail]);
  return "alerted";
}

async function main() {
  const env = process.env;
  const target = new URL(env.GOBASE_PROBE_URL);
  if (target.protocol !== "https:" || target.username || target.password) {
    throw Error("Use an HTTPS probe URL without embedded credentials.");
  }
  const name = (env.GOBASE_PROBE_NAME || target.hostname)
    .replace(/[\r\n]/g, " ")
    .slice(0, 100);
  const delay = Number(env.GOBASE_PROBE_INTERVAL_MS || 30_000);
  if (!Number.isInteger(delay) || delay < 1000 || delay > 60000) {
    throw Error("Set a probe interval between 1000 and 60000 milliseconds.");
  }
  const dryRun = process.argv.includes("--dry-run");
  if (
    !dryRun &&
    !(env.GOBASE_ALERT_FROM && env.GOBASE_ALERT_TO && env.RESEND_API_KEY)
  ) {
    throw Error(
      "Set GOBASE_ALERT_FROM, GOBASE_ALERT_TO and RESEND_API_KEY, or use --dry-run.",
    );
  }

  const headers = env.GOBASE_PROBE_API_KEY
    ? { apikey: env.GOBASE_PROBE_API_KEY }
    : {};
  const mode =
    env.GOBASE_ALERT_TEST === "1"
      ? "GoBase test alert"
      : "GoBase availability alert";
  const reference = randomUUID();
  const outcome = await checkTwice(
    async () => {
      const result = await probe(
        target,
        headers,
        fetch,
        env.GOBASE_CHECK_DASHBOARD === "1",
      );
      console.log(name + " · " + result.detail);
      return result;
    },
    () => wait(delay),
    async (failures) => {
      if (dryRun) {
        console.log("Two failed probes. Alert suppressed by dry run.");
        return;
      }
      const subject = mode + " · " + name + " · " + reference.slice(0, 8);
      const text = [
        mode,
        name,
        "UTC time " + new Date().toISOString(),
        "Two consecutive checks failed (" + failures.join(", ") + ").",
        "Reference " + reference,
      ].join("\n");
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.RESEND_API_KEY,
          "Content-Type": "application/json",
          "Idempotency-Key": "gobase-availability/" + reference,
        },
        body: JSON.stringify({
          from: env.GOBASE_ALERT_FROM,
          to: [env.GOBASE_ALERT_TO],
          subject,
          text,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok)
        throw Error(
          "Resend did not accept the alert (HTTP " + response.status + ").",
        );
      const receipt = await response.json();
      if (!receipt.id) throw Error("Resend returned no alert message ID.");
      console.log(subject);
      console.log("Resend accepted alert " + receipt.id);
    },
  );
  console.log("Availability result · " + outcome);
  process.exitCode = outcome === "alerted" ? 1 : 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
