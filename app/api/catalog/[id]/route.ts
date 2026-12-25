import { audited } from "../../audit";
import {migrated} from "../../../product-image";
import { createClient } from "@supabase/supabase-js";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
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
  const { data, error } = await api.rpc("catalog", { shop: id });
  if (error || !data)
    return Response.json(
      { error: "Store unavailable" },
      { status: error ? 400 : 404, headers },
    );
  for (const p of data.products) {
    p.images = p.images.map(
      (x: string) => migrated(x,new URL(req.url).origin)??api.storage.from("catalog").getPublicUrl(x).data.publicUrl,
    );
    p.orderUrl = new URL("/shop/" + id + "?product=" + p.id, req.url).href;
  }
  return Response.json(data, { headers });
}

export const GET = audited("catalog", handleGet, headers);
