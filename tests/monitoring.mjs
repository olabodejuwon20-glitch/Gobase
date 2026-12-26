import assert from "node:assert/strict";
import test from "node:test";
import { privateEvent } from "../app/monitoring/privacy.ts";
test("Sentry preserves diagnostic locations while discarding private values", () => {
  const event = privateEvent({
    message: "customer@example.test",
    user: { email: "customer@example.test" },
    request: { headers: { authorization: "secret" }, data: "secret" },
    breadcrumbs: [{ message: "secret" }],
    extra: { secret: "secret" },
    contexts: { secret: "secret" },
    tags: {
      request_id: "uuid",
      route: "images",
      status: "500",
      token: "secret",
    },
    exception: {
      values: [
        {
          type: "Error",
          value: "secret",
          stacktrace: {
            frames: [
              {
                filename: "https://example.test/file.js?token=secret",
                lineno: 42,
                vars: { secret: "secret" },
              },
            ],
          },
        },
      ],
    },
  });
  const text = JSON.stringify(event);
  assert.doesNotMatch(text, /secret|customer@example|authorization/);
  assert.equal(event.exception.values[0].stacktrace.frames[0].lineno, 42);
  assert.equal(event.tags.request_id, "uuid");
});

test("Sentry source map identifiers survive private-data filtering", () => {
  const debug_id = "12345678-1234-1234-1234-123456789012";
  const event = privateEvent({
    debug_meta: {
      images: [
        {
          type: "sourcemap",
          debug_id,
          code_file: "https://example.test/app.js?key=private",
          secret: "private",
        },
        { type: "macho", debug_id, code_file: "private" },
      ],
    },
  });
  assert.deepEqual(event.debug_meta.images, [
    { type: "sourcemap", debug_id, code_file: "https://example.test/app.js" },
  ]);
  assert.doesNotMatch(JSON.stringify(event), /private/);
});
