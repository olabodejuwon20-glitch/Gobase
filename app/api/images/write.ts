import { createHash, createPrivateKey, sign } from "node:crypto";
const digest = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");

// Only the GoBase server can authorize a specific normalized object for a short time.
export async function saveProcessedImage(
  url: string,
  key: string,
  authorization: string,
  destination: string,
  path: string,
  type: string,
  bytes: Buffer,
) {
  const manifest = JSON.stringify({
    destination,
    path,
    type,
    expires: Date.now() + 60000,
    user: digest(authorization),
    sha256: digest(bytes),
  });
  const signature = sign(
    null,
    Buffer.from(manifest),
    createPrivateKey({
      key: Buffer.from(key, "base64"),
      format: "der",
      type: "pkcs8",
    }),
  );
  const res = await fetch(new URL("/functions/v1/image-writer", url), {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: authorization,
      "Content-Type": type,
      "x-manifest": manifest,
      "x-signature": signature.toString("base64"),
    },
    body: new Uint8Array(bytes),
  });
  await res.body?.cancel();
  return res.status;
}
