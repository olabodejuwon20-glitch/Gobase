import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.3";
import { clean } from "./handler.mjs";
const issuer = "https://token.actions.githubusercontent.com";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks"));
const url = Deno.env.get("SUPABASE_URL");
async function authorize(token) {
  const { payload } = await jwtVerify(token, keys, {
    issuer,
    audience: url + "/functions/v1/image-cleanup",
    algorithms: ["RS256"],
    maxTokenAge: "5m",
    requiredClaims: ["exp"],
  });
  return (
    payload.repository_id === "1503325606" &&
    payload.ref === "refs/heads/main" &&
    payload.workflow_ref ===
      "olabodejuwon20-glitch/Gobase/.github/workflows/image-cleanup.yml@refs/heads/main" &&
    ["schedule", "workflow_dispatch", "push"].includes(payload.event_name)
  );
}
async function api(path, method, body) {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const response = await fetch(url + path, {
    method,
    redirect: "error",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error();
  return response.json();
}
Deno.serve((req) => clean(req, authorize, api));
