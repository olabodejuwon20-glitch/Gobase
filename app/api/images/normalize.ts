import sharp from "sharp";

export async function normalizeImage(file: Blob) {
  const limit = 5 * 1024 * 1024;
  if (!file.size || file.size > limit) throw Error("Invalid image size");
  const image = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 32000000,
    failOn: "warning",
  });
  const { format, pages } = await image.metadata();
  if (
    !["jpeg", "png", "webp"].includes(format) ||
    file.type !== "image/" + format ||
    (pages ?? 1) !== 1
  )
    throw Error("Invalid image format");
  // Apply EXIF orientation before re-encoding without source metadata.
  const bytes = await image.rotate().toBuffer();
  if (bytes.length > limit) throw Error("Processed image exceeds 5 MB");
  return bytes;
}
