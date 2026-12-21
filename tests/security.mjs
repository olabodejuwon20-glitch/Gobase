import test from "node:test";
import assert from "node:assert/strict";
import {
  readObject,
  privateHeaders,
  budgetStatus,
} from "../app/api/security.ts";
const post = (body, headers = {}) =>
  new Request("https://example.test/", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
    body,
    duplex: "half",
  });
test("JSON object parser rejects oversized, malformed and non-JSON data", async () => {
  assert.deepEqual(await readObject(post('{"text":"hello"}')), {
    text: "hello",
  });
  for (const body of [
    "[]",
    "null",
    '"data"',
    "{",
    new Uint8Array([245]),
    '{"text":"' + "x".repeat(8192) + '"}',
  ])
    assert.equal(await readObject(post(body)), null);
  assert.equal(
    await readObject(post("{}", { "content-length": "8193" })),
    null,
  );
  assert.equal(
    await readObject(post("{}", { "content-type": "text/plain" })),
    null,
  );
});
test("Stream limits count bytes across chunks, including split UTF-8", async () => {
  const json = '{"word":"café"}';
  const data = new TextEncoder().encode(json);
  const stream = () =>
    new ReadableStream({
      start(c) {
        for (const byte of data) c.enqueue(Uint8Array.of(byte));
        c.close();
      },
    });
  assert.deepEqual(await readObject(post(stream()), data.length), {
    word: "café",
  });
  assert.equal(await readObject(post(stream()), data.length - 1), null);
});
test("Quota errors fail closed and give a retry interval only when throttled", () => {
  assert.equal(budgetStatus({ code: "PT429" }), 429);
  assert.equal(budgetStatus({ code: "42501" }), 403);
  assert.equal(budgetStatus(null), 503);
  assert.equal(privateHeaders(429).get("retry-after"), "60");
  assert.equal(privateHeaders(403).has("retry-after"), false);
  assert.match(privateHeaders(200).get("cache-control"), /no-store/);
});
