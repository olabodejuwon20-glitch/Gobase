// Idempotently create the four public HTTPS monitors using a Better Stack API token.
const key = process.env.BETTERSTACK_API_TOKEN;
if (!key)
  throw Error("Set BETTERSTACK_API_TOKEN in the local secret environment.");
const base = "https://uptime.betterstack.com/api/v2";
async function api(path, method = "GET", payload) {
  const response = await fetch(base + path, {
    method,
    redirect: "error",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok)
    throw Error("Better Stack request failed with HTTP " + response.status);
  return response.json();
}
const existing = [];
let page = 1;
for (;;) {
  const result = await api("/monitors?page=" + page);
  existing.push(...result.data);
  if (!result.pagination?.next) break;
  page++;
  if (page > 100) throw Error("Monitor pagination limit reached");
}
for (const [name, url] of [
  ["GoBase website", "https://gobase-silk.vercel.app/"],
  ["GoBase console", "https://gobase-silk.vercel.app/console"],
  ["GoBase support", "https://gobase-silk.vercel.app/support"],
  ["GoBase public SDK", "https://gobase-silk.vercel.app/gobase.js"],
]) {
  const old = existing.find((m) => m.attributes.url === url);
  if (old) {
    console.log(
      name + " already exists. Review its alert recipients in Better Stack.",
    );
    continue;
  }
  await api("/monitors", "POST", {
    pronounceable_name: name,
    url,
    monitor_type: "status",
    check_frequency: 60,
    request_timeout: 15,
    confirmation_period: 60,
    recovery_period: 60,
    paused: false,
    email: true,
    sms: false,
    call: false,
  });
  console.log(name + " created. Confirm the operator email in Better Stack.");
}
