"use client";
import { use, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Inputs } from "../../modules";
const api = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, detectSessionInUrl: false } },
    )
  : null;
export default function Form({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params),
    [form, set] = useState<any>(),
    [message, say] = useState("Loading…"),
    [busy, wait] = useState(false);
  useEffect(() => {
    api?.rpc("website_request", { resource: id }).then(({ data, error }) => {
      set(data);
      say(error ? "Form unavailable." : "");
    });
  }, [id]);
  return (
    <main className="studio">
      <section style={{ maxWidth: 580, margin: "5vh auto" }}>
        <strong>GoBase</strong>
        {form && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              if (fields.get("trap") || busy) return;
              wait(true);
              const { data, error } = await api!.rpc("website_request", {
                resource: id,
                payload: Object.fromEntries(
                  form.fields.map((f: any) => [
                    f.name,
                    fields.get("f_" + f.name),
                  ]),
                ),
              });
              wait(false);
              if (!error) set(null);
              say(
                error?.code === "PT429"
                  ? "This form received too many enquiries. Please wait a minute and try again."
                  : error
                    ? "Check your answers or try again later."
                    : data.message,
              );
            }}
          >
            <h1>{form.title}</h1>
            <input hidden name="trap" tabIndex={-1} autoComplete="off" />
            <Inputs fields={form.fields} />
            <button disabled={busy} className="primary">
              Submit
            </button>
          </form>
        )}
        <p aria-live="polite">{message}</p>
      </section>
    </main>
  );
}
