import { captureMessage } from "@sentry/nextjs";
import { randomUUID } from "node:crypto";

// Route labels are constants. Never include request URLs, bodies or credentials.
export function audited<Args extends [Request, ...unknown[]]>(
  route: string,
  handler: (...args: Args) => Promise<Response>,
  errorHeaders?: Record<string, string>,
) {
  return async (...args: Args) => {
    const requestId = randomUUID();
    const start = performance.now();
    let response: Response;
    try {
      response = await handler(...args);
    } catch {
      response = Response.json(
        { error: "Request failed.", requestId },
        {
          status: 500,
          headers: { ...errorHeaders, "Cache-Control": "no-store" },
        },
      );
    }

    response.headers.set("X-Request-ID", requestId);
    if (response.headers.has("Access-Control-Allow-Origin"))
      response.headers.append("Access-Control-Expose-Headers", "X-Request-ID");
    const status = response.status;
    const outcome =
      status === 401 || status === 403
        ? "denied"
        : status === 429
          ? "throttled"
          : status >= 500
            ? "failed"
            : response.ok
              ? "success"
              : "rejected";
    const entry = JSON.stringify({
      event: "gobase.api",
      time: new Date().toISOString(),
      requestId,
      route,
      method: args[0].method,
      status,
      outcome,
      durationMs: Math.round(performance.now() - start),
    });
    if (status >= 500) {
      captureMessage("GoBase API failure", {
        level: "error",
        tags: { route, request_id: requestId, status: String(status) },
      });
      console.error(entry);
    } else if (status >= 400) console.warn(entry);
    else console.info(entry);
    return response;
  };
}
