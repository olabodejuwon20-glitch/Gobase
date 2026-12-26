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
