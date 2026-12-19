export function GET() {
  return Response.json(
    {
      configured: Boolean(
        process.env.RESEND_API_KEY &&
        process.env.ORDER_EMAIL_FROM &&
        process.env.CRON_SECRET,
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
