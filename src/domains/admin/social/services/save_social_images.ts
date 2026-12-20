import type { SocialPieceImageDto } from "../types/social_piece";

/**
 * Getting the final images onto a phone without losing quality. The files
 * are fetched exactly as stored and then handed to the device: on a phone
 * through the system share sheet (which offers "save images" to the gallery),
 * elsewhere as ordinary downloads. No step resizes or re-encodes them.
 */
export const SAVE_IMAGES_RESULT = {
  shared: "shared",
  downloaded: "downloaded",
  cancelled: "cancelled",
} as const;

export type SaveImagesResult =
  (typeof SAVE_IMAGES_RESULT)[keyof typeof SAVE_IMAGES_RESULT];

function extensionOf(image: SocialPieceImageDto, mimeType: string): string {
  const fromName = /\.([a-z0-9]{2,5})$/i.exec(image.fileName)?.[1];
  if (fromName) return fromName.toLowerCase();
  return mimeType === "image/png" ? "png" : "jpg";
}

function safeBaseName(title: string): string {
  const cleaned = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "pieza";
}

/**
 * Downloads every image of a piece, in order, as files named so the gallery
 * keeps that order ("kids-1.png", "kids-2.png"…).
 */
export async function fetchSocialImageFiles(
  images: SocialPieceImageDto[],
  title: string,
  signal: AbortSignal,
): Promise<File[]> {
  const baseName = safeBaseName(title);
  return Promise.all(
    images.map(async (image, index) => {
      const response = await fetch(image.publicUrl, { signal });
      if (!response.ok) throw new Error("social_image_fetch_failed");
      const blob = await response.blob();
      return new File(
        [blob],
        `${baseName}-${index + 1}.${extensionOf(image, blob.type)}`,
        { type: blob.type || "image/png" },
      );
    }),
  );
}

function isTouchDevice(): boolean {
  return (
    navigator.maxTouchPoints > 0 &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before releasing the blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Must run directly from a tap or click with the files already fetched:
 * phones only open the share sheet while the gesture is still active.
 */
export async function saveSocialImageFiles(
  files: File[],
): Promise<SaveImagesResult> {
  if (
    isTouchDevice() &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files })
  ) {
    try {
      await navigator.share({ files });
      return SAVE_IMAGES_RESULT.shared;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError")
        return SAVE_IMAGES_RESULT.cancelled;
      // Sharing was refused: fall back to plain downloads.
    }
  }
  files.forEach(downloadFile);
  return SAVE_IMAGES_RESULT.downloaded;
}
