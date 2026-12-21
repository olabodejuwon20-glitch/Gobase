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
