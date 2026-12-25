import { audited } from "../../audit";
import { after } from "next/server";
import { sendOrderEmails } from "../../../order-mail";
import { createClient } from "@supabase/supabase-js";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};
export const OPTIONS = audited(
  "orders",
  async (_req: Request) => {
    return new Response(null, { status: 204, headers });
  },
  headers,
);
async function handlePost(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const reject = () =>
    Response.json(
      { error: "Check availability, quantity and delivery details." },
      { headers, status: 400 },
    );
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(req.headers.get("content-length")) > 8192
  )
    return reject();
  const data = await req.json().catch(() => null);
  if (
    !data ||
    !Number.isInteger(data.qty) ||
    data.qty < 1 ||
    data.qty > 999 ||
    !["item", "code", "buyer", "contact", "address"].every(
      (k) =>
        typeof data[k] === "string" && data[k].trim() && data[k].length <= 500,
    )
  )
    return reject();
  const { item, code, qty, buyer, contact, address } = data;
  const api = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const result = await api.rpc("request_order", {
    shop: id,
    item,
    code,
    qty,
    buyer,
    contact,
    address,
  });
  if (result.error || !result.data) return reject();
  after(() =>
    sendOrderEmails(result.data).catch(() =>
      console.error("Order email processing failed."),
    ),
  );
  return Response.json({ receipt: result.data }, { headers, status: 201 });
}

export const POST = audited("orders", handlePost, headers);
