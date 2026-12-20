import assert from "node:assert/strict";
import { test } from "node:test";
import { previewContent, readContentFile } from "../app/content-file.ts";

test("imports CSV and JSON into a preview of title, slug and body", () => {
  const draft = { title: "Consulting", slug: "consulting", body: "First paragraph.\nSecond paragraph." };
  const csv = 'title,slug,body\nConsulting,consulting,"First paragraph.\nSecond paragraph."\n';
  for (const rows of [readContentFile(csv, "content.csv"), readContentFile(JSON.stringify([draft]), "content.json")]) {
    assert.deepEqual(previewContent(rows, [])[0].draft, draft);
  }
});

test("skips an existing slug, a duplicate row, and invalid records", () => {
  const first = { title: "Consulting", slug: "consulting", body: "Book a session." };
  const duplicate = { ...first, title: "Alternative title" };
  const newEntry = { title: "About", slug: "about", body: "Our team." };
  const result = previewContent([first, duplicate, newEntry, newEntry, { ...first, slug: "Bad slug" }, null], ["consulting"]);
  assert.deepEqual(result.flatMap(row => row.draft ?? []), [newEntry]);
  assert.equal(result.filter(row => row.issue).length, 5);
});

test("rejects unsupported sources, malformed JSON and oversized files", () => {
  assert.throws(() => readContentFile("[]", "program.js"), /CSV or JSON/);
  assert.throws(() => readContentFile("{", "contents.json"), /valid JSON/);
  assert.throws(() => readContentFile("x".repeat(1_000_001), "contents.json"), /under 1 MB/);
});
