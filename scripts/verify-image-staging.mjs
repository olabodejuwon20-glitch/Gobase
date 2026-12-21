// Run only against the synthetic restore project and a local app built for that project.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(url, "https://qwozuolizbqtzqkoxkcd.supabase.co");
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const fixtures = process.env.GOBASE_RESTORE_FIXTURES;
const json = (name) =>
  JSON.parse(readFileSync(fixtures + "/" + name + ".json", "utf8"));
const site = json("source").sites[0].id;
const accounts = json("accounts");
const auth = { persistSession: false, autoRefreshToken: false };
const clients = [];
const check = ({ data, error }) => {
  if (error) throw Error(error.message);
  return data;
};
try {
  for (const { email, password } of accounts) {
    const client = createClient(url, key, { auth });
    const { session } = check(
      await client.auth.signInWithPassword({ email, password }),
    );
    clients.push({ client, session });
  }
  const [{ client: owner, session }, { client: other }] = clients;
  const sites = (client) =>
    client.from("sites").select("id").eq("id", site).then(check);
  assert.equal((await sites(owner)).length, 1);
  assert.equal((await sites(other)).length, 0);
  assert.equal(check(await owner.rpc("dashboard_maintenance")), false);
  assert.equal(check(await owner.rpc("support_inbox")).staff, false);
  assert.ok((await owner.rpc("console_operations")).error);
  assert.ok((await owner.rpc("console_report_context")).error);
  console.log("Hosted account isolation and founder restrictions passed");
  const bytes = await sharp({
    create: { width: 24, height: 32, channels: 3, background: "green" },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  const inbox = owner.storage.from("image-inbox"),
    env = "Staging";
  const upload = async (destination, invalid = false) => {
    const store = owner.storage.from(destination);
    const path = [
      session.user.id,
      site,
      destination,
      env,
      crypto.randomUUID(),
    ].join("/");
    const options = { contentType: "image/jpeg", cacheControl: "0" };
    let final;
    try {
      check(
        await inbox.upload(
          path,
          invalid ? Buffer.from("invalid") : bytes,
          options,
        ),
      );
      assert.ok((await other.storage.from("image-inbox").download(path)).error);
      const response = await fetch("http://127.0.0.1:3198/api/images", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + session.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ path }),
      });
      const result = await response.json();
      if (response.status !== (invalid ? 422 : 200))
        throw Error("Processing " + response.status + " " + result.error);
      final = result.path;
      assert.ok((await inbox.download(path)).error);
      if (invalid) return;
      assert.ok(final.startsWith(site + "/"));
      const file = check(await store.download(final));
      const meta = await sharp(
        Buffer.from(await file.arrayBuffer()),
      ).metadata();
      assert.equal(meta.orientation, undefined);
      assert.equal(meta.exif, undefined);
      assert.equal(meta.width, 32);
      if (destination === "gobase")
        assert.ok(
          (await other.storage.from(destination).download(final)).error,
        );
      else {
        const pub = await fetch(store.getPublicUrl(final).data.publicUrl);
        assert.equal(pub.status, 200);
        await pub.body.cancel();
      }
      console.log(
        destination +
          " upload, normalization, visibility and inbox cleanup passed",
      );
    } finally {
      check(await inbox.remove([path]));
      if (final) {
        check(await store.remove([final]));
        if (destination === "gobase") {
          const reread = await store.download(
            final,
            { cacheNonce: crypto.randomUUID() },
            { cache: "no-store" },
          );
          assert.ok(reread.error, "Deleted private object was still returned");
          console.log("Immediate private image deletion check passed");
        }
      }
    }
  };
  await upload("catalog");
  await upload("gobase");
  await upload("catalog", true);
  console.log("Invalid image rejected and temporary file removed");
  const oldClient = createClient(url, key, {
    auth,
    global: { headers: { Authorization: "Bearer " + session.access_token } },
  });
  assert.equal((await sites(oldClient)).length, 1);
  check(await owner.auth.signOut({ scope: "local" }));
  assert.equal((await sites(oldClient)).length, 0);
  console.log("Hosted session revocation passed");
} finally {
  for (const { client } of clients)
    await client.auth.signOut({ scope: "local" });
}
