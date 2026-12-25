import { audited } from "../../audit";
import { createClient } from "@supabase/supabase-js";
const headers = {
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
};
async function handleGet(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const api = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { data, error } = await api.rpc("site_content", { shop: id });
  return Response.json(data || { error: "Public content unavailable" }, {
    status: error ? 400 : data ? 200 : 404,
    headers,
  });
}

export const GET = audited("content", handleGet, headers);
