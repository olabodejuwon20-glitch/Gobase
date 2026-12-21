/** Bound both declared and streamed bodies, including requests without Content-Length. */
export async function readObject(
  request: Request,
  limit = 8192,
): Promise<Record<string, unknown> | null> {
  if (
    !request.body ||
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/json"
  )
    return null;
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > limit)) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0,
    text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) return null;
      text += decoder.decode(value, { stream: true });
    }
    const data = JSON.parse(text + decoder.decode());
    return data && typeof data === "object" && !Array.isArray(data)
      ? data
      : null;
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
export function budgetStatus(error: { code?: string } | null) {
  if (error?.code === "PT429") return 429;
  if (error?.code === "42501") return 403;
  return 503;
}
export function privateHeaders(status: number) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (status === 429) headers.set("Retry-After", "60");
  return headers;
}
