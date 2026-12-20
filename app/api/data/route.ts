import { audited } from "../audit";
import { createClient } from "@supabase/supabase-js";
async function handleGet(req: Request) {
  const token = req.headers
    .get("authorization")
    ?.match(/^Bearer (gb_[0-9a-f]{64})$/)?.[1];
  if (!token)
    return Response.json({ error: "Bearer key required" }, { status: 401 });
  const api = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { data, error } = await api.rpc("website_request", {
    token,
    resource: new URL(req.url).searchParams.get("id"),
  });
  return Response.json(error ? { error: "Request denied" } : data, {
    status: error ? 403 : 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const GET = audited("data", handleGet);
