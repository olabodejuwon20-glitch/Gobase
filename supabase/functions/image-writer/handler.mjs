import { createHash, createPublicKey, verify } from "node:crypto";
import { Buffer } from "node:buffer";
const digest = (value) => createHash("sha256").update(value).digest("hex");
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const reply = (status) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export function writer(publicKey, url, anon, service, request = fetch) {
  const key = createPublicKey({
    key: Buffer.from(publicKey, "base64"),
    format: "der",
    type: "spki",
  });
  return async (req) => {
    if (req.method !== "POST") return reply(405);
    const manifest = req.headers.get("x-manifest");
    const signature = req.headers.get("x-signature");
    const authorization = req.headers.get("authorization");
    if (
      !authorization?.startsWith("Bearer ") ||
      !manifest ||
      manifest.length > 1024 ||
      !signature ||
      !verify(
        null,
        Buffer.from(manifest),
        key,
        Buffer.from(signature, "base64"),
      )
    )
      return reply(403);
    try {
      const { destination, path, expires, type, user, sha256 } =
        JSON.parse(manifest);
      const [shop, env, id] = path.split("/");
      if (
        !Number.isSafeInteger(expires) ||
        expires < Date.now() ||
        expires > Date.now() + 90000 ||
        user !== digest(authorization) ||
        !uuid.test(shop) ||
        type !== req.headers.get("content-type") ||
        !["image/png", "image/jpeg", "image/webp"].includes(type)
      )
        return reply(403);
      const catalog =
        destination === "catalog" &&
        uuid.test(env) &&
        path === shop + "/" + env;
      const media =
        destination === "gobase" &&
        ["Production", "Staging", "Development"].includes(env) &&
        uuid.test(id) &&
        path === shop + "/" + env + "/" + id;
      if (!catalog && !media) return reply(400);
      const bytes = new Uint8Array(await req.arrayBuffer());
      if (!bytes.length || bytes.length > 5242880 || digest(bytes) !== sha256)
        return reply(400);
      // PostgREST verifies the original caller's JWT, session, MFA and site rights.
      const permission = await request(url + "/rest/v1/rpc/can_process_image", {
        method: "POST",
        redirect: "error",
        headers: {
          apikey: anon,
          Authorization: authorization,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ shop, destination }),
      });
      if (!permission.ok || (await permission.json()) !== true)
        return reply(403);
      // Only the final create uses the internal service role. Replays cannot overwrite.
      const saved = await request(
        url + "/storage/v1/object/" + destination + "/" + path,
        {
          method: "POST",
          redirect: "error",
          headers: {
            apikey: service,
            Authorization: "Bearer " + service,
            "Content-Type": type,
            "x-upsert": "false",
            "Cache-Control": media
              ? "private, no-store, max-age=0"
              : "public, max-age=3600",
          },
          body: bytes,
        },
      );
      await saved.body?.cancel();
      return reply(saved.ok ? 204 : 502);
    } catch {
      return reply(502);
    }
  };
}
