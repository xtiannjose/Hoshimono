import { randomUUID } from "node:crypto";

import { mediaStore } from "@/lib/media";
import {
  photoProblem,
  toWebp,
  type PhotoProblem as Problem,
} from "@/lib/photos";

// Claim photos (ADR 0016), through the same media store as Product photos.

export const MAX_PHOTOS = 3;

export type PhotoProblem = Problem | "too_many_photos";

/** What is wrong with these photos, or null when they are fine. */
export async function checkPhotos(
  photos: Buffer[]
): Promise<PhotoProblem | null> {
  if (photos.length > MAX_PHOTOS) return "too_many_photos";
  for (const bytes of photos) {
    const problem = await photoProblem(bytes);
    if (problem) return problem;
  }
  return null;
}

export async function storePhotos(
  claimId: string,
  photos: Buffer[]
): Promise<string[]> {
  return Promise.all(
    photos.map(async (bytes) =>
      mediaStore().put(
        `claims/${claimId}/${randomUUID()}.webp`,
        await toWebp(bytes),
        "image/webp"
      )
    )
  );
}
