import { socialIdSchema } from "@/domains/admin/social/services/social_campaign_schemas";
import {
  addUploadedSocialImage,
  assertSocialCampaignAcceptsImages,
} from "@/domains/admin/social/services/social_campaign_service";
import {
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import type { SocialCampaignApiResponse } from "@/domains/admin/social/types/api_responses";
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
 * Uploads one photo to the campaign. The file is written to Storage by the
 * server, so the stored location never comes from the browser.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> },
): Promise<NextResponse<SocialCampaignApiResponse>> {
  const { campaignId } = await params;
  return socialRoute(
    request,
    async () => {
      const id = socialIdSchema.safeParse(campaignId);
      if (!id.success) throw new SocialRouteError("validation_error", 400);
      const form = await request.formData().catch(() => null);
      const file = form?.get("file");
      if (!(file instanceof File))
        throw new SocialRouteError("image_required", 400);
      const validation = validateAdminStorageImageFile(file);
      if (!validation.ok) throw new SocialRouteError(validation.message, 400);
      await assertSocialCampaignAcceptsImages(id.data, 1);

      const bucket = getSupabaseCatalogStorageBucket();
      const path = buildAdminStorageImagePath(
        { scope: ADMIN_STORAGE_IMAGE_SCOPE.social, entityId: id.data },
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
          campaign: await addUploadedSocialImage(id.data, {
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
