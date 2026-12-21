import { saveProcessedImage } from "./write";
import { readObject, privateHeaders, budgetStatus } from "../security";
import { createClient } from "@supabase/supabase-js";
import { audited } from "../audit";
import { normalizeImage } from "./normalize";

const uuid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
function fail(status: number, error: string) {
  return Response.json({ error }, { status, headers: privateHeaders(status) });
}
async function processImage(req: Request) {
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer "))
    return fail(401, "Sign in to upload images.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const secret = process.env.GOBASE_IMAGE_SIGNING_KEY;
  if (!secret) return fail(503, "Image processing is not configured.");
  const client = createClient(
    url,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    },
  );
  const {
    data: { user },
  } = await client.auth.getUser(authorization.slice(7));
  if (!user) return fail(401, "Sign in again.");
  const path = (await readObject(req))?.path;
  if (typeof path !== "string") return fail(400, "Invalid upload reference.");
  const parts = path.split("/");
  const [owner, shop, destination, env, id] = parts;
  if (
    parts.length !== 5 ||
    owner !== user.id ||
    !uuid.test(shop) ||
    !uuid.test(id) ||
    !["catalog", "gobase"].includes(destination) ||
    !["Production", "Staging", "Development"].includes(env)
  )
    return fail(400, "Invalid upload reference.");
  const budget = await client.rpc("operation_budget", { operation: "images" });
  if (budget.error || budget.data !== true) {
    const status = budgetStatus(budget.error);
    return fail(
      status,
      status === 429
        ? "Upload limit reached. Please retry in a minute."
        : "Unable to authorize upload.",
    );
  }
  const inbox = client.storage.from("image-inbox");
  const { data: source, error } = await inbox.download(
    path,
    { cacheNonce: crypto.randomUUID() },
    { cache: "no-store" },
  );
  if (error || !source) return fail(404, "Upload unavailable.");
  const cleanup = await inbox.remove([path]);
  if (cleanup.error) return fail(503, "Could not clear the temporary upload.");
  let bytes: Buffer;
  try {
    bytes = await normalizeImage(source);
  } catch {
    return fail(
      422,
      "Choose a valid still JPEG, PNG or WebP under 32 megapixels and 5 MB.",
    );
  }
  const permission = await client.rpc("can_process_image", {
    shop,
    destination,
  });
  if (permission.error || permission.data !== true)
    return fail(403, "Image upload permission required.");
  const output =
    destination === "catalog"
      ? [shop, crypto.randomUUID()]
      : [shop, env, crypto.randomUUID()];
  const status = await saveProcessedImage(
    url,
    secret,
    authorization,
    destination,
    output.join("/"),
    source.type,
    bytes,
  );
  if (status === 403) return fail(403, "Image upload permission required.");
  if (status !== 204) return fail(502, "Could not save the image.");
  return Response.json(
    { path: output.join("/"), bytes: bytes.length },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export const POST = audited("images", processImage);
