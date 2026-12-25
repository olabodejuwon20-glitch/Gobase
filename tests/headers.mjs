import assert from "node:assert/strict";
import { test } from "node:test";
const base = process.env.GOBASE_TEST_URL || "http://localhost:3181";
assert.match(base, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
for (const path of [
  "/",
  "/console",
  "/support",
  "/admin/00000000-0000-4000-8000-000000000000",
]) {
  test(
    "Sensitive page " + path + " blocks frames and referrer leakage",
    async () => {
      const r = await fetch(base + path, { redirect: "manual" });
      assert.equal(r.status, 200);
      assert.match(
        r.headers.get("content-security-policy") || "",
        /frame-ancestors 'none'/,
      );
      assert.equal(r.headers.get("referrer-policy"), "no-referrer");
      assert.equal(r.headers.get("x-frame-options"), "DENY");
      assert.equal(r.headers.get("x-content-type-options"), "nosniff");
      assert.match(r.headers.get("permissions-policy") || "", /camera=\(\)/);
      await r.body?.cancel();
    },
  );
}
test("Form embeds and cross-origin SDK remain available", async () => {
  const form = await fetch(
    base + "/forms/00000000-0000-4000-8000-000000000000",
  );
  assert.equal(form.status, 200);
  assert.equal(form.headers.has("x-frame-options"), false);
  assert.doesNotMatch(
    form.headers.get("content-security-policy") || "",
    /frame-ancestors 'none'/,
  );
  const sdk = await fetch(base + "/gobase.js");
  assert.equal(sdk.status, 200);
  assert.equal(sdk.headers.get("access-control-allow-origin"), "*");
});

test("API responses carry distinct server-generated audit references", async () => {
  const id = "00000000-0000-4000-8000-000000000000";
  const seen = new Set();
  for (const [method, route, status, cors] of [
    ["GET", "order-email-status", 200],
    ["GET", "data", 401],
    ["GET", "jobs/order-email", 401],
    ["GET", `collections/${id}/records`, 401],
    ["POST", "images", 401],
    ["POST", "console", 401],
    ["POST", `shopify/${id}`, 401],
    ["POST", `forms/${id}`, 415, true],
    ["POST", `orders/${id}`, 400, true],
    ["OPTIONS", `forms/${id}`, 204, true],
    ["OPTIONS", `orders/${id}`, 204, true],
  ]) {
    const response = await fetch(base + "/api/" + route, {
      method,
      redirect: "manual",
      headers: { "X-Request-ID": id, Origin: "https://example.test" },
    });
    await response.body?.cancel();
    const label = method + " " + route;
    assert.equal(response.status, status, label);
    const reference = response.headers.get("x-request-id");
    assert.match(
      reference,
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
      label,
    );
    assert.ok(!seen.has(reference), label);
    seen.add(reference);
    assert.equal(
      response.headers.get("access-control-allow-origin"),
      cors ? "*" : null,
      label,
    );
    if (cors)
      assert.match(
        response.headers.get("access-control-expose-headers"),
        /\bX-Request-ID\b/i,
        label,
      );
    if (method === "OPTIONS") {
      assert.match(
        response.headers.get("access-control-allow-methods"),
        /\bPOST\b/,
      );
      assert.equal(
        response.headers.get("access-control-allow-headers"),
        "Content-Type",
      );
    }
  }
});
