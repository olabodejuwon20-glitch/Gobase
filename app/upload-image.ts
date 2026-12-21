import type { SupabaseClient } from "@supabase/supabase-js";

export async function uploadImage(
  api: SupabaseClient,
  site: string,
  destination: "catalog" | "gobase",
  env: string,
  image: Blob,
) {
  const {
    data: { session },
  } = await api.auth.getSession();
  if (!session) throw Error("Sign in to upload images.");
  const inbox = api.storage.from("image-inbox");
  const path = [
    session.user.id,
    site,
    destination,
    env,
    crypto.randomUUID(),
  ].join("/");
  const { error } = await inbox.upload(path, image, {
    contentType: image.type,
    cacheControl: "0",
  });
  if (error) throw error;
  try {
    const response = await fetch("/api/images", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + session.access_token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ path }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || "Image processing failed.");
    return result as { path: string; bytes: number };
  } finally {
    await inbox.remove([path]).catch(() => undefined);
  }
}
