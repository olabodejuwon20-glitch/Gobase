import { audited } from "../../../../audit";
import { createClient } from "@supabase/supabase-js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cache = { "Cache-Control": "private, no-store" };
const errors: Record<string, [number, string]> = {
  "28000": [401, "Invalid or revoked collection key."],
  "42501": [403, "This key does not permit this operation."],
  P0002: [404, "Collection or record not found."],
  PT429: [429, "Collection key rate limit reached. Try again in one minute."],
  "22023": [400, "Invalid collection request or payload."],
  "22007": [422, "A date field is invalid."],
  "22008": [422, "A date field is invalid."],
  "23514": [422, "Record failed validation."],
  P0001: [422, "Record does not match the collection fields."],
};

type Context = { params: Promise<{ collection: string; record?: string[] }> };
function fail(
  status: number,
  error: string,
  headers: Record<string, string> = {},
) {
  return Response.json(
    { error },
    { status, headers: { ...cache, ...headers } },
  );
}
async function request(req: Request, { params }: Context) {
  const key = req.headers
    .get("authorization")
    ?.match(/^Bearer (gb_[0-9a-f]{64})$/)?.[1];
  if (!key) return fail(401, "Collection Bearer key required.");
  const { collection, record = [] } = await params;
  if (
    !uuid.test(collection) ||
    record.length > 1 ||
    (record[0] && !uuid.test(record[0]))
  ) {
    return fail(404, "Collection or record not found.");
  }
  if (
    (req.method === "POST" && record.length) ||
    (["PATCH", "DELETE"].includes(req.method) && !record.length)
  ) {
    return fail(405, "Method is unavailable here.", {
      Allow: record.length ? "GET, PATCH, DELETE" : "GET, POST",
    });
  }
  const url = new URL(req.url);
  const cursor = url.searchParams.get("cursor");
  const limit = url.searchParams.get("limit") ?? "20";
  if (
    (cursor !== null && !uuid.test(cursor)) ||
    !/^\d{1,3}$/.test(limit) ||
    Number(limit) < 1 ||
    Number(limit) > 100
  ) {
    return fail(400, "Use a valid cursor and a limit from 1 to 100.");
  }
  let payload = null;
  if (req.method === "POST" || req.method === "PATCH") {
    if (
      req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/json"
    ) {
      return fail(415, "Send an application/json body.");
    }
    const raw = await req.text().catch(() => "");
    if (Buffer.byteLength(raw) > 100000)
      return fail(413, "Record body exceeds 100 KB.");
    try {
      payload = JSON.parse(raw);
    } catch {
      return fail(400, "Invalid JSON body.");
    }
  }

  const api = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false },
    },
  );
  const { data, error } = await api.rpc("collection_records", {
    api_token: key,
    collection_ref: collection,
    record_ref: record[0] ?? null,
    operation: req.method,
    payload,
    after_id: cursor,
    page_size: Number(limit),
  });
  if (error) {
    const [status, message] = errors[error.code] ?? [
      500,
      "Could not complete the collection operation.",
    ];
    return fail(status, message, status === 429 ? { "Retry-After": "60" } : {});
  }
  if (req.method === "DELETE")
    return new Response(null, { status: 204, headers: cache });
  return Response.json(data, {
    status: req.method === "POST" ? 201 : 200,
    headers: cache,
  });
}

const records = audited("collections", request);
export { records as GET, records as POST, records as PATCH, records as DELETE };
