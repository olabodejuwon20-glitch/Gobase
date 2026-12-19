import paths from "./migrated.json";
const files = new Set(paths);
export function migrated(path: string, origin?: string) {
  return files.has(path)
    ? (origin ??
        (typeof window === "undefined" ? "" : window.location.origin)) +
        "/migrated/" +
        path +
        ".jpg"
    : null;
}
