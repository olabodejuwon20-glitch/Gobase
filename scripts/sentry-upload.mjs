import { createSentrySDK } from "sentry";
import { execFileSync } from "node:child_process";
import { readdir, unlink } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

async function removeClientMaps(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await removeClientMaps(file);
    else if (entry.isFile() && entry.name.endsWith(".map")) await unlink(file);
  }
}
export async function finishBuild({
  root = ".next",
  env = process.env,
  clientFactory = createSentrySDK,
  revision = () =>
    execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
} = {}) {
  const clientRoot = path.join(root, "static");
  if (!env.SENTRY_AUTH_TOKEN) {
    await removeClientMaps(clientRoot);
    console.log("Sentry upload skipped. Browser source maps removed.");
    return;
  }
  if (!env.SENTRY_ORG || !env.SENTRY_PROJECT)
    throw Error("Missing Sentry upload target.");
  const client = clientFactory({
    token: env.SENTRY_AUTH_TOKEN,
    org: env.SENTRY_ORG,
  });
  const release = env.SENTRY_RELEASE || env.VERCEL_GIT_COMMIT_SHA || revision();
  let uploaded = 0;
  for (const directory of [path.join(root, "server"), clientRoot]) {
    const result = await client.sourcemap.upload({
      directory,
      target: env.SENTRY_ORG + "/" + env.SENTRY_PROJECT,
      release,
      wait: "180",
    });
    if (!(result.filesUploaded > 0))
      throw Error("Sentry source map upload returned no files.");
    uploaded += result.filesUploaded;
  }
  await removeClientMaps(clientRoot);
  console.log(
    "Sentry processed source maps for " +
      uploaded +
      " files. Browser source maps removed.",
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    try {
      process.loadEnvFile(".env.local");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    await finishBuild();
  } catch {
    console.error("Sentry source map upload failed. Deployment stopped.");
    process.exitCode = 1;
  }
}
