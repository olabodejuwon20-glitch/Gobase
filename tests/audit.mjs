import assert from "node:assert/strict";
import { test } from "node:test";
import { audited } from "../app/api/audit.ts";

test("API audit references are unique and exclude private input and errors", async (t) => {
  const logs = [];
  for (const method of ["info", "warn", "error"])
    t.mock.method(console, method, (value) => logs.push(value));

  const ids = new Set();
  for (const [status, outcome] of [
    [201, "success"],
    [400, "rejected"],
    [401, "denied"],
    [403, "denied"],
    [429, "throttled"],
    [500, "failed"],
  ]) {
    const handler = audited("forms", async () => {
      if (status === 500) throw Error("private-details");
      return new Response("example", {
        status,
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    });
    const response = await handler(
      new Request("https://example.test/?private-details", {
        method: "POST",
        headers: {
          authorization: "private-details",
          "X-Request-ID": "private-details",
        },
        body: "private-details",
      }),
    );
    const line = logs.pop();
    assert.ok(!line.includes("private-details"));
    const entry = JSON.parse(line);
    assert.equal(entry.outcome, outcome);
    assert.equal(entry.status, status);
    assert.equal(response.status, status);
    assert.equal(response.headers.get("X-Request-ID"), entry.requestId);
    assert.ok(!ids.has(entry.requestId));
    ids.add(entry.requestId);
    if (status === 500)
      assert.equal((await response.json()).requestId, entry.requestId);
    else
      assert.equal(
        response.headers.get("Access-Control-Expose-Headers"),
        "X-Request-ID",
      );
  }
});

test("only public handlers expose a failure reference across origins", async (t) => {
  const logs = [];
  t.mock.method(console, "error", (line) => logs.push(JSON.parse(line)));
  for (const publicRoute of [true, false]) {
    const handler = audited(
      publicRoute ? "forms" : "images",
      async () => {
        throw Error("private-details");
      },
      publicRoute ? { "Access-Control-Allow-Origin": "*" } : undefined,
    );
    const response = await handler(new Request("https://example.test/"));
    assert.equal(response.status, 500);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(
      response.headers.get("Access-Control-Allow-Origin"),
      publicRoute ? "*" : null,
    );
    assert.equal(
      response.headers.get("Access-Control-Expose-Headers"),
      publicRoute ? "X-Request-ID" : null,
    );
    const entry = logs.pop();
    assert.equal(entry.outcome, "failed");
    assert.deepEqual(await response.json(), {
      error: "Request failed.",
      requestId: entry.requestId,
    });
  }
});
