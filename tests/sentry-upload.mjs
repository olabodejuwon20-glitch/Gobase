import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { finishBuild } from "../scripts/sentry-upload.mjs";
test("Source maps require confirmed uploads and browser maps are never published", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "gobase-maps-"));
  try {
    await mkdir(path.join(root, "static"));
    const map = path.join(root, "static", "app.js.map");
    const js = path.join(root, "static", "app.js");
    await writeFile(map, "source");
    await writeFile(js, "javascript");
    await finishBuild({ root, env: {} });
    await assert.rejects(readFile(map), { code: "ENOENT" });
    assert.equal(await readFile(js, "utf8"), "javascript");
    const env = {
      SENTRY_AUTH_TOKEN: "fixture",
      SENTRY_ORG: "fixture",
      SENTRY_PROJECT: "fixture",
      SENTRY_RELEASE: "release",
    };
    let uploads = [];
    const factory =
      (bad = false) =>
      () => ({
        release: { create: async () => {}, finalize: async () => {} },
        sourcemap: {
          upload: async (options) => {
            uploads.push(options);
            return { filesUploaded: bad ? 0 : 2 };
          },
        },
      });
    await writeFile(map, "source");
    await assert.rejects(
      finishBuild({ root, env, clientFactory: factory(true) }),
      /no files/,
    );
    assert.equal(await readFile(map, "utf8"), "source");
    uploads = [];
    await finishBuild({ root, env, clientFactory: factory() });
    assert.equal(uploads.length, 2);
    assert.ok(
      uploads.every(
        (x) =>
          x.release === "release" &&
          x.wait === "180" &&
          x.target === "fixture/fixture",
      ),
    );
    await assert.rejects(readFile(map), { code: "ENOENT" });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
