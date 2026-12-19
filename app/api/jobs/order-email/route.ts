import { sendOrderEmails } from "../../../order-mail";

export const maxDuration = 60;
export async function GET(req: Request) {
  if (
    !process.env.CRON_SECRET ||
    req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET
  ) {
    return new Response(null, { status: 401 });
  }
  const processed = await sendOrderEmails();
  return new Response(null, { status: processed ? 204 : 503 });
}
