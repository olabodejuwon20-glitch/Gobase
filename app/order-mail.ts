import "server-only";
import { createClient } from "@supabase/supabase-js";

type Message = {
  id: string;
  lease: string;
  order_id: string;
  kind: "owner" | "customer";
  recipient: string;
  shop_name: string;
  payload: {
    site: string;
    title: string;
    selection: string;
    quantity: number;
    total: number;
    currency: string;
  };
};

export async function sendOrderEmails(orderRef?: string) {
  const workerSecret = process.env.CRON_SECRET;
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  if (!workerSecret || !key || !from) return false;
  const api = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { data, error } = await api.rpc("lease_order_emails", {
    worker_secret: workerSecret,
    order_ref: orderRef ?? null,
  });
  if (error) {
    console.error("Could not lease order emails.");
    return false;
  }
  for (const message of data as Message[]) {
    let accepted = false;
    try {
      const { payload, shop_name, order_id } = message;
      const owner = message.kind === "owner";
      const total = new Intl.NumberFormat("en", {
        style: "currency",
        currency: payload.currency,
      }).format(payload.total);
      const subject = owner
        ? "New order request"
        : "We received your order request";
      const details = [
        shop_name,
        "",
        owner
          ? "A customer placed an order request."
          : "The store will confirm availability and delivery. No payment has been taken.",
        "",
        payload.quantity + " × " + payload.title,
        payload.selection,
        "Total: " + total,
        "Reference: " + order_id,
      ];
      if (owner && process.env.ORDER_ADMIN_ORIGIN) {
        details.push(
          "",
          "Manage the order in GoBase",
          new URL("/admin/" + payload.site, process.env.ORDER_ADMIN_ORIGIN)
            .href,
        );
      }
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          "Idempotency-Key": "order-email/" + message.id,
        },
        body: JSON.stringify({
          from,
          to: [message.recipient],
          subject: shop_name.replace(/[\r\n]/g, " ") + " · " + subject,
          text: details.join("\n"),
        }),
        signal: AbortSignal.timeout(6000),
      });
      accepted = result.ok;
      if (!accepted)
        console.error(
          "Order email provider rejected a message.",
          result.status,
        );
    } catch {
      console.error("Order email attempt did not complete.");
    }
    const completion = await api.rpc("finish_order_email", {
      worker_secret: workerSecret,
      message_id: message.id,
      lease_id: message.lease,
      delivered: accepted,
    });
    if (completion.error)
      console.error("Could not record the order email result.");
    // Resend plans can limit requests per second.
    await new Promise((resolve) => setTimeout(resolve, 550));
  }
  return true;
}
