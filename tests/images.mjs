import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { normalizeImage } from "../app/api/images/normalize.ts";

for (const format of ["jpeg", "png", "webp"]) {
  test(format + " uploads lose metadata and preserve orientation", async () => {
    const source = await sharp({
      create: { width: 30, height: 60, channels: 3, background: "blue" },
    }).withMetadata({ orientation: 6 }).toFormat(format).toBuffer();
    const bytes = await normalizeImage(new Blob([source], { type: "image/" + format }));
    const result = await sharp(bytes).metadata();
    assert.equal(result.format, format);
    assert.equal(result.width, 60);
    assert.equal(result.height, 30);
    assert.equal(result.exif, undefined);
    await assert.rejects(normalizeImage(new Blob([source], { type: "image/gif" })));
  });
}
test("rejects truncated and oversized files", async () => {
  for (const bytes of [Buffer.from("ffd8ff", "hex"), Buffer.alloc(5242881)]) {
    await assert.rejects(normalizeImage(new Blob([bytes], { type: "image/jpeg" })));
  }
});
