import assert from "node:assert/strict";
import { test } from "node:test";
import { checkTwice, probe } from "../scripts/check-availability.mjs";

for (const { checks, outcome, alerts } of [
  { checks: [true], outcome: "healthy", alerts: 0 },
  { checks: [false, true], outcome: "recovered", alerts: 0 },
  { checks: [false, false], outcome: "alerted", alerts: 1 },
]) {
  test("availability check " + outcome, async () => {
    let called = 0;
    let paused = 0;
    let sent = 0;
    const result = await checkTwice(
      async () => {
        assert.ok(called < checks.length);
        return { ok: checks[called++], detail: "HTTP 503" };
      },
      async () => {
        paused++;
      },
      async (failures) => {
        assert.deepEqual(failures, ["HTTP 503", "HTTP 503"]);
        sent++;
      },
    );
    assert.equal(result, outcome);
    assert.equal(called, checks.length);
    assert.equal(paused, checks.length - 1);
    assert.equal(sent, alerts);
  });
}

test("the probe keeps credentials on the configured host", async () => {
  const result = await probe(
    "https://staging.example.test/health",
    { apikey: "example" },
    async (_, options) => {
      assert.equal(options.redirect, "manual");
      return new Response(null, {
        status: 302,
        headers: { Location: "https://elsewhere.example.test" },
      });
    },
  );
  assert.deepEqual(result, { ok: false, detail: "HTTP 302" });
});

test("dashboard monitoring catches missing security headers even on HTTP 200", async () => {
  const headers = new Headers({
    "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  });
  const check = () =>
    probe(
      "https://example.test",
      {},
      async () => new Response(null, { headers }),
      true,
    );
  assert.equal((await check()).ok, true);
  headers.set("Content-Security-Policy", "frame-ancestors 'self'");
  assert.equal((await check()).ok, false);
});
