import { test } from "node:test";
import assert from "node:assert/strict";
import { clean } from "../supabase/functions/image-cleanup/handler.mjs";
const name = [
  crypto.randomUUID(),
  crypto.randomUUID(),
  "catalog",
  "Production",
  crypto.randomUUID(),
].join("/");
const old = { name, touched: new Date(Date.now() - 90000000).toISOString() };
const req = new Request("https://fixture.test", {
  method: "POST",
  headers: { authorization: "Bearer test" },
});
test("Only expired inbox originals are sent to the Storage delete API", async () => {
  let writes = 0;
  for (const item of [
    old,
    { ...old, touched: new Date().toISOString() },
    { ...old, name: "../catalog/file" },
    null,
  ]) {
    const response = await clean(
      req,
      () => !!item,
      async (path, method, body) => {
        if (method === "POST") return [item];
        writes++;
        assert.equal(path, "/storage/v1/object/image-inbox");
        assert.deepEqual(body, { prefixes: [name] });
        return [old];
      },
    );
    assert.equal(response.status, item === old ? 200 : item ? 502 : 403);
  }
  assert.equal(writes, 1);
});
