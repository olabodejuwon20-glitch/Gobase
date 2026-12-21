import { readObject, privateHeaders, budgetStatus } from "../security";
import { createClient } from "@supabase/supabase-js";
import { audited } from "../audit";
function reply(answer: string, status = 200) {
  return Response.json({ answer }, { status, headers: privateHeaders(status) });
}
export const POST = audited("console.report", async (request: Request) => {
  const token = request.headers.get("authorization");
  if (!token?.startsWith("Bearer ")) return reply("Sign in first.", 401);
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { headers: { Authorization: token } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const question = (await readObject(request))?.question;
  if (typeof question !== "string" || !question.trim() || question.length > 500)
    return reply("Enter a question of up to 500 characters.", 400);
  const { data, error } = await client.rpc("console_report_context");
  if (error || !data) {
    const status = budgetStatus(error);
    if (status === 429)
      return reply("Report limit reached. Please retry in a minute.", 429);
    if (
      status === 403 ||
      error?.code === "PGRST301" ||
      error?.code === "PGRST303"
    )
      return reply("Verify founder access.", 403);
    return reply(
      error?.code === "PT503"
        ? "AI analysis is paused."
        : "Platform metrics unavailable.",
      503,
    );
  }
  const key = process.env.GOBASE_ADMIN_OPENROUTER_KEY?.trim();
  if (!key)
    return reply(
      "AI analysis is not configured. Open Platform report for current metrics.",
      503,
    );
  const { users, websites, workspaces, week, pending, reviews, at } = data;
  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(55000),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "openrouter/free",
          provider: { data_collection: "deny" },
          max_tokens: 650,
          messages: [
            {
              role: "system",
              content:
                "You are GoBase Admin AI. Answer only platform questions based on supplied counts. Week is daily new websites oldest to today UTC. Pending is unsent emails, reviews is open privacy requests. You have no tools and cannot execute changes. Never claim an action occurred. Be concise and acknowledge missing data.",
            },
            {
              role: "user",
              content: JSON.stringify({
                users,
                websites,
                workspaces,
                week,
                pending,
                reviews,
                at,
                question,
              }),
            },
          ],
        }),
      },
    );
    if (response.status === 429)
      return reply(
        "Free AI capacity is limited. Try again later or open Platform report.",
        429,
      );
    if (!response.ok)
      return reply(
        "OpenRouter is unavailable. Open Platform report for current metrics.",
        502,
      );
    const answer = (await response.json()).choices?.[0]?.message?.content;
    return typeof answer === "string" && answer.trim()
      ? reply(answer.trim())
      : reply("No analysis returned. Try again later.", 502);
  } catch {
    return reply("AI analysis could not finish. Try again later.", 503);
  }
});
