import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { normalizeImage } from "../app/api/images/normalize.ts";

for (const format of ["jpeg", "png", "webp"]) {
  test(format + " uploads lose metadata and preserve orientation", async () => {
    const source = await sharp({
      create: { width: 30, height: 60, channels: 3, background: "blue" },
    })
      .withMetadata({ orientation: 6 })
      .toFormat(format)
      .toBuffer();
    const bytes = await normalizeImage(
      new Blob([source], { type: "image/" + format }),
    );
    const result = await sharp(bytes).metadata();
    assert.equal(result.format, format);
    assert.equal(result.width, 60);
    assert.equal(result.height, 30);
    assert.equal(result.exif, undefined);
    await assert.rejects(
      normalizeImage(new Blob([source], { type: "image/gif" })),
    );
  });
}
test("rejects truncated and oversized files", async () => {
  for (const bytes of [Buffer.from("ffd8ff", "hex"), Buffer.alloc(5242881)]) {
    await assert.rejects(
      normalizeImage(new Blob([bytes], { type: "image/jpeg" })),
    );
  }
});

import { generateKeyPairSync } from "node:crypto";
import { writer } from "../supabase/functions/image-writer/handler.mjs";
import { saveProcessedImage } from "../app/api/images/write.ts";

test("Image writer binds content to the user and destination, and rechecks site access", async (t) => {
  const keys = generateKeyPairSync("ed25519");
  const publicKey = keys.publicKey
    .export({ type: "spki", format: "der" })
    .toString("base64");
  const privateKey = keys.privateKey
    .export({ type: "pkcs8", format: "der" })
    .toString("base64");
  const url = "https://testfixture.supabase.co";
  const site = crypto.randomUUID(),
    token = "Bearer fixture-user";
  let allowed = true;
  const saved = [];
  const fake = async (target, opts) => {
    if (target.endsWith("/can_process_image")) {
      assert.equal(opts.headers.Authorization, token);
      assert.equal(opts.headers.apikey, "fixture-public");
      assert.equal(JSON.parse(opts.body).shop, site);
      return Response.json(allowed);
    }
    assert.equal(opts.headers.Authorization, "Bearer fixture-service");
    assert.equal(opts.headers["x-upsert"], "false");
    assert.equal(
      opts.headers["Cache-Control"],
      target.includes("/gobase/")
        ? "private, no-store, max-age=0"
        : "public, max-age=3600",
    );
    saved.push(target);
    return Response.json({});
  };
  const handle = writer(
    publicKey,
    url,
    "fixture-public",
    "fixture-service",
    fake,
  );
  let last;
  t.mock.method(globalThis, "fetch", async (target, options) => {
    last = options;
    return handle(new Request(target, options));
  });
  const bytes = await sharp({
    create: { width: 2, height: 2, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  for (const [destination, path] of [
    ["catalog", site + "/" + crypto.randomUUID()],
    ["gobase", site + "/Production/" + crypto.randomUUID()],
  ]) {
    assert.equal(
      await saveProcessedImage(
        url,
        privateKey,
        token,
        destination,
        path,
        "image/png",
        bytes,
      ),
      204,
    );
    assert.equal(
      saved.at(-1),
      url + "/storage/v1/object/" + destination + "/" + path,
    );
  }
  const retry = (headers = {}, body = bytes) =>
    handle(
      new Request(url, {
        ...last,
        headers: { ...last.headers, ...headers },
        body,
      }),
    );
  assert.equal((await retry({ Authorization: "Bearer other" })).status, 403);
  assert.equal(
    (
      await retry({
        "x-manifest": last.headers["x-manifest"].replace(
          "Production",
          "Staging",
        ),
      })
    ).status,
    403,
  );
  assert.equal((await retry({}, "different bytes")).status, 400);
  allowed = false;
  assert.equal((await retry()).status, 403);
  assert.equal(saved.length, 2);
});
