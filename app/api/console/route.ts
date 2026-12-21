import { createClient } from "@supabase/supabase-js";
import { audited } from "../audit";
function reply(answer: string, status = 200) {
  return Response.json(
    { answer },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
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
  const { data, error } = await client.rpc("founder_snapshot");
  if (error || !data || data.challenge)
    return reply("Verify founder access.", 403);
  const key = process.env.GOBASE_ADMIN_OPENAI_KEY;
  if (!key)
    return reply(
      "AI analysis is not configured. Open Platform report for current metrics.",
      503,
    );
  const { question } = await request.json();
  if (typeof question !== "string" || !question.trim() || question.length > 500)
    return reply("Enter a question of up to 500 characters.", 400);
  const { users, websites, workspaces, week, pending, reviews, at } = data;
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      store: false,
      max_output_tokens: 350,
      instructions:
        "You are GoBase Admin AI. Answer only platform questions based on supplied counts. Week is daily new websites oldest to today UTC. Pending is unsent emails, reviews is open privacy requests. You have no tools and cannot execute changes. Never claim an action occurred. Be concise and acknowledge missing data.",
      input: JSON.stringify({
        users,
        websites,
        workspaces,
        week,
        pending,
        reviews,
        at,
        question,
      }),
    }),
  });
  if (!response.ok) return reply("AI analysis unavailable.", 502);
  const result = await response.json();
  return reply(
    result.output?.find((item: { type: string }) => item.type === "message")
      ?.content?.[0]?.text || "No report available.",
  );
});
