import { audited } from "../../audit";
import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};
export const OPTIONS = audited(
  "forms",
  async (_req: Request) => {
    return new Response(null, { status: 204, headers });
  },
  headers,
);

function response(data: unknown, status = 200) {
  return Response.json(data, { headers, status });
}

async function request(id: string, payload?: Record<string, string>) {
  const api = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { data, error } = await api.rpc("website_request", {
    resource: id,
    ...(payload ? { payload } : {}),
  });
  if (error?.code === "PT429") {
    return Response.json(
      {
        error:
          "This form received too many enquiries. Please wait a minute and try again.",
      },
      { status: 429, headers: { ...headers, "Retry-After": "60" } },
    );
  }
  if (error?.code === "P0002")
    return response({ error: "Form unavailable." }, 404);
  return error || !data
    ? response(
        {
          error: payload
            ? "Check your answers or try again later."
            : "Form unavailable.",
        },
        payload ? 400 : 404,
      )
    : response(data, payload ? 201 : 200);
}

type Context = { params: Promise<{ id: string }> };
async function handleGet(_req: NextRequest, { params }: Context) {
  return request((await params).id);
}

async function handlePost(req: NextRequest, { params }: Context) {
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return response({ error: "Send a JSON object of form answers." }, 415);
  }
  const payload = await req.json().catch(() => null);
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    Object.keys(payload).length > 30 ||
    Object.values(payload).some(
      (value) => typeof value !== "string" || value.length > 4000,
    )
  ) {
    return response({ error: "Check your answers." }, 400);
  }
  return request((await params).id, payload);
}

export const GET = audited("forms", handleGet, headers);

export const POST = audited("forms", handlePost, headers);
