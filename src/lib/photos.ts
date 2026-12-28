import sharp from "sharp";

import { MAX_IMAGE_PIXELS } from "@/lib/media";

// Photos Customers send (Freshness Claims, Discount IDs): checked, then
// kept as WebP no larger than 1600 pixels a side.

export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const FORMATS = new Set(["jpeg", "png", "webp"]);

export type PhotoProblem = "photo_too_big" | "photo_type";

/** What is wrong with this photo, or null when it is fine. */
export async function photoProblem(
  bytes: Buffer
): Promise<PhotoProblem | null> {
  if (bytes.length > MAX_PHOTO_BYTES) return "photo_too_big";
  try {
    const meta = await sharp(bytes).metadata();
    if (!meta.format || !FORMATS.has(meta.format)) return "photo_type";
    if ((meta.width ?? 0) * (meta.height ?? 0) > MAX_IMAGE_PIXELS)
      return "photo_too_big";
  } catch {
    return "photo_type";
  }
  return null;
}

/** A checked photo as WebP, turned the way the camera held it. */
export function toWebp(bytes: Buffer): Promise<Buffer> {
  return sharp(bytes, { limitInputPixels: MAX_IMAGE_PIXELS })
    .rotate()
    .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
}
