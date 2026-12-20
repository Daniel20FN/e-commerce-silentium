import { detectImageSignature } from "@/domains/admin/media/services/catalog_image_storage";
import { buildAdminStorageImagePath } from "@/domains/admin/storage/services/admin_storage_image";
import { ADMIN_STORAGE_IMAGE_SCOPE } from "@/domains/admin/storage/types/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseCatalogStorageBucket } from "@/lib/supabase/shared";
import type { SocialPieceDto } from "../types/social_piece";
import { SocialCampaignError } from "./social_campaign_service";
import {
  addSocialPieceImage,
  assertSocialPieceAcceptsImage,
} from "./social_piece_service";

/**
 * Direct-to-Storage upload of a final image, for clients that cannot send the
 * bytes through the panel (agents). The server picks the location and hands
 * out a one-time signed URL; the file is registered only after the stored
 * object has been checked. Bytes never pass through the app, so they are not
 * limited by the hosting body size and are never re-encoded.
 */
export const SOCIAL_PIECE_UPLOAD_MAX_BYTES = 8 * 1024 * 1024;

const PIECE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const SAFE_PATH = /^[a-z0-9][a-z0-9/_.-]{0,400}$/;

function pieceFolder(pieceId: string): string {
  return `pieza-${pieceId}`;
}

/** True only for locations this module itself hands out for the piece. */
export function isSocialPieceUploadPath(
  pieceId: string,
  path: string,
): boolean {
  return (
    SAFE_PATH.test(path) &&
    !path.includes("..") &&
    !path.includes("//") &&
    path.startsWith(
      `catalog/${ADMIN_STORAGE_IMAGE_SCOPE.social}/${pieceFolder(pieceId).toLowerCase()}/`,
    )
  );
}

export interface SocialPieceUploadRequest {
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface SocialPieceUploadTicket {
  uploadPath: string;
  signedUrl: string;
}

export async function prepareSocialPieceUpload(
  pieceId: string,
  request: SocialPieceUploadRequest,
): Promise<SocialPieceUploadTicket> {
  if (!PIECE_IMAGE_TYPES.includes(request.contentType))
    throw new SocialCampaignError("unsupported_image_type", 422);
  if (request.sizeBytes > SOCIAL_PIECE_UPLOAD_MAX_BYTES)
    throw new SocialCampaignError("file_too_large", 422);
  await assertSocialPieceAcceptsImage(pieceId);
  const uploadPath = buildAdminStorageImagePath(
    { scope: ADMIN_STORAGE_IMAGE_SCOPE.social, entityId: pieceFolder(pieceId) },
    {
      name: request.fileName,
      size: request.sizeBytes,
      type: request.contentType,
    },
  );
  const { data, error } = await createSupabaseAdminClient()
    .storage.from(getSupabaseCatalogStorageBucket())
    .createSignedUploadUrl(uploadPath, { upsert: false });
  if (error || !data)
    throw new SocialCampaignError("storage_upload_failed", 409);
  return { uploadPath, signedUrl: data.signedUrl };
}

/**
 * Registers an uploaded file on its piece after checking what was actually
 * stored: it must exist, be within the size cap and really be an image. A
 * file that fails the check is deleted.
 */
export async function completeSocialPieceUpload(
  pieceId: string,
  uploadPath: string,
): Promise<SocialPieceDto> {
  if (!isSocialPieceUploadPath(pieceId, uploadPath))
    throw new SocialCampaignError("social_piece_upload_invalid", 422);
  const bucket = getSupabaseCatalogStorageBucket();
  const storage = createSupabaseAdminClient().storage.from(bucket);
  const { data, error } = await storage.download(uploadPath);
  if (error || !data)
    throw new SocialCampaignError("social_piece_upload_missing", 404);
  const signature = detectImageSignature(
    new Uint8Array(await data.slice(0, 64).arrayBuffer()),
  );
  if (
    !signature ||
    !PIECE_IMAGE_TYPES.includes(signature) ||
    data.size > SOCIAL_PIECE_UPLOAD_MAX_BYTES
  ) {
    await storage.remove([uploadPath]).catch(() => undefined);
    throw new SocialCampaignError("unsupported_image_type", 422);
  }
  return addSocialPieceImage(pieceId, {
    bucket,
    path: uploadPath,
    publicUrl: storage.getPublicUrl(uploadPath).data.publicUrl,
    fileName: uploadPath.slice(uploadPath.lastIndexOf("/") + 1).slice(0, 200),
  });
}
