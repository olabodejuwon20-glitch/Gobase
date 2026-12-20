// Browser-side validation complements the Storage bucket type and size limits.
export async function validImage(file: Blob) {
  if (!file.size || file.size > 5 * 1024 * 1024) return false;
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  switch (file.type) {
    case "image/png":
      return header.startsWith("\x89PNG\r\n\x1a\n");
    case "image/jpeg":
      return header.startsWith("\xff\xd8\xff");
    case "image/webp":
      return header.startsWith("RIFF") && header.slice(8) === "WEBP";
    default:
      return false;
  }
}
