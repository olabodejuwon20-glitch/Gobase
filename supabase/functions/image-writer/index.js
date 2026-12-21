import { writer } from "./handler.mjs";
import { verificationKey } from "./key.js";
Deno.serve(
  writer(
    verificationKey,
    Deno.env.get("SUPABASE_URL"),
    Deno.env.get("SUPABASE_ANON_KEY"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  ),
);
