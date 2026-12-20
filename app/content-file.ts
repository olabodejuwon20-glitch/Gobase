import Papa from "papaparse";

export type ContentDraft = { title: string; slug: string; body: string };
export const contentImportLimit = 1_000_000;

export function readContentFile(text: string, filename: string): unknown[] {
  if (new TextEncoder().encode(text).length > contentImportLimit) {
    throw Error("Choose a file under 1 MB.");
  }
  const source = text.replace(/^\uFEFF/, "");
  let rows: unknown;
  if (/\.csv$/i.test(filename)) {
    const result = Papa.parse(source, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (header) => header.trim().toLowerCase(),
    });
    if (result.errors.length)
      throw Error("Check the CSV headers, quotes and column count.");
    rows = result.data;
  } else if (/\.json$/i.test(filename)) {
    try {
      rows = JSON.parse(source);
    } catch {
      throw Error("Choose a valid JSON file containing an array of entries.");
    }
  } else {
    throw Error("Choose a CSV or JSON file.");
  }
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 500) {
    throw Error("Choose a file with 1–500 entries.");
  }
  return rows;
}

export function previewContent(
  rows: unknown[],
  publishedAndDraftSlugs: string[],
) {
  const seen = new Set(publishedAndDraftSlugs);
  return rows.map(
    (
      row,
      index,
    ): {
      index: number;
      label: string;
      draft?: ContentDraft;
      issue?: string;
    } => {
      const invalid = (issue: string, label = "Row " + (index + 1)) => ({
        index,
        label,
        issue,
      });
      if (!row || typeof row !== "object" || Array.isArray(row))
        return invalid("Expected an entry object.");
      const { title, slug, body } = row as Record<string, unknown>;
      const label =
        typeof title === "string" && title.trim()
          ? title.trim().slice(0, 160)
          : undefined;
      if (
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 160
      )
        return invalid("Enter a title of 1–160 characters.", label);
      if (
        typeof slug !== "string" ||
        slug.trim().length > 100 ||
        !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug.trim())
      ) {
        return invalid(
          "Use a lowercase slug with letters, numbers and hyphens.",
          label,
        );
      }
      if (typeof body !== "string" || !body.trim() || body.length > 16000) {
        return invalid("Enter a text body of 1–16,000 characters.", label);
      }
      const key = slug.trim();
      if (seen.has(key))
        return invalid(
          "Slug already exists. This entry will be skipped.",
          label,
        );
      seen.add(key);
      return {
        index,
        label: title.trim(),
        draft: { title: title.trim(), slug: key, body },
      };
    },
  );
}
