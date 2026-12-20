import { socialIdSchema } from "@/domains/admin/social/services/social_campaign_schemas";
import {
  addSocialPieceImage,
  assertSocialPieceAcceptsImage,
} from "@/domains/admin/social/services/social_piece_service";
import {
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import type { SocialPieceApiResponse } from "@/domains/admin/social/types/api_responses";
import { SOCIAL_PIECE_MAX_IMAGE_BYTES } from "@/domains/admin/social/types/social_piece";
import {
  ADMIN_STORAGE_IMAGE_CACHE_CONTROL,
  buildAdminStorageImagePath,
  validateAdminStorageImageFile,
} from "@/domains/admin/storage/services/admin_storage_image";
import { ADMIN_STORAGE_IMAGE_SCOPE } from "@/domains/admin/storage/types/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseCatalogStorageBucket } from "@/lib/supabase/shared";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Uploads one final image to the piece, byte for byte: nothing is resized or
 * re-encoded, so the file a person later downloads is the one that was made.
 * The server writes it to Storage; the location never comes from the browser.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ pieceId: string }> },
): Promise<NextResponse<SocialPieceApiResponse>> {
  const { pieceId } = await params;
  return socialRoute(
    request,
    async () => {
      const id = socialIdSchema.safeParse(pieceId);
      if (!id.success) throw new SocialRouteError("validation_error", 400);
      const form = await request.formData().catch(() => null);
      const file = form?.get("file");
      if (!(file instanceof File))
        throw new SocialRouteError("image_required", 400);
      const validation = validateAdminStorageImageFile(file);
      if (!validation.ok) throw new SocialRouteError(validation.message, 400);
      if (file.size > SOCIAL_PIECE_MAX_IMAGE_BYTES)
        throw new SocialRouteError("file_too_large", 400);
      await assertSocialPieceAcceptsImage(id.data);

      const bucket = getSupabaseCatalogStorageBucket();
      const path = buildAdminStorageImagePath(
        {
          scope: ADMIN_STORAGE_IMAGE_SCOPE.social,
          entityId: `pieza-${id.data}`,
        },
        file,
      );
      const storage = createSupabaseAdminClient().storage.from(bucket);
      const upload = await storage.upload(path, file, {
        cacheControl: ADMIN_STORAGE_IMAGE_CACHE_CONTROL,
        contentType: file.type,
        upsert: false,
      });
      if (upload.error)
        throw new SocialRouteError("storage_upload_failed", 503);
      try {
        return {
          piece: await addSocialPieceImage(id.data, {
            bucket,
            path,
            publicUrl: storage.getPublicUrl(path).data.publicUrl,
            fileName: file.name.slice(0, 200),
          }),
        };
      } catch (error) {
        // The record was not saved: do not leave an unreferenced public file.
        await storage.remove([path]).catch(() => undefined);
        throw error;
      }
    },
    { successStatus: 201 },
  );
}
