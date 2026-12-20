import { useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  contentImportLimit,
  previewContent,
  readContentFile,
} from "./content-file";

export default function ContentImporter({
  api,
  site,
  env,
  slugs,
  lock,
  onImported,
  guided,
}: {
  api: SupabaseClient;
  site: string;
  env: string;
  slugs: string[];
  lock: (value: boolean) => void;
  onImported: (count: number) => void;
  guided: boolean;
}) {
  const [rows, setRows] = useState<unknown[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => previewContent(rows, slugs), [rows, slugs]);
  const drafts = preview.flatMap((row) => (row.draft ? [row.draft] : []));

  async function choose(file?: File) {
    if (!file || busy) return;
    setRows([]);
    setMessage("");
    setBusy(true);
    lock(true);
    try {
      if (file.size > contentImportLimit)
        throw Error("Choose a file under 1 MB.");
      setRows(readContentFile(await file.text(), file.name));
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
      lock(false);
    }
  }

  async function save() {
    if (busy || !drafts.length) return;
    setBusy(true);
    lock(true);
    setMessage("");
    try {
      const { error } = await api.from("items").insert(
        drafts.map(({ title, slug, body }) => ({
          site,
          env,
          kind: "entry",
          title,
          data: { slug, body },
          published: false,
        })),
      );
      if (error)
        throw Error(
          error.code === "23505"
            ? "A slug was added since this preview. Refresh the Content page and review the file again."
            : "The import could not be confirmed. Refresh Content and check the entries before retrying.",
        );
      setRows([]);
      onImported(drafts.length);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
      lock(false);
    }
  }

  return (
    <details className="imports" open={guided || undefined}>
      <summary>Import content</summary>
      <p>
        Upload CSV or JSON with title, slug and body. Entries are saved as
        drafts in {env}. Media and layouts can be connected separately.
      </p>
      <a href="/templates/content-import.csv" download>
        Download sample CSV
      </a>
      <fieldset disabled={busy}>
        <label>
          Content file
          <input
            type="file"
            accept=".csv,.json"
            onChange={(event) => {
              void choose(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </label>
        {preview.length > 0 && (
          <>
            <p>
              {drafts.length} drafts ready · {preview.length - drafts.length}{" "}
              rows skipped
            </p>
            <ul className="importRows" aria-label="Content import preview">
              {preview.map((row) => (
                <li key={row.index}>
                  <strong>{row.label}</strong> ·{" "}
                  {row.draft ? "/" + row.draft.slug + " · Draft" : row.issue}
                </li>
              ))}
            </ul>
            <button
              className="primary"
              disabled={!drafts.length}
              onClick={() => void save()}
            >
              Import {drafts.length} as drafts
            </button>
          </>
        )}
      </fieldset>
      <p role="status">{message}</p>
    </details>
  );
}
