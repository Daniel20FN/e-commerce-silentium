import { socialIdSchema } from "@/domains/admin/social/services/social_campaign_schemas";
import { removeSocialImage } from "@/domains/admin/social/services/social_campaign_service";
import {
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import type { SocialCampaignApiResponse } from "@/domains/admin/social/types/api_responses";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ campaignId: string; imageId: string }> },
): Promise<NextResponse<SocialCampaignApiResponse>> {
  const { campaignId, imageId } = await params;
  return socialRoute(request, async () => {
    const campaign = socialIdSchema.safeParse(campaignId);
    const image = socialIdSchema.safeParse(imageId);
    if (!campaign.success || !image.success)
      throw new SocialRouteError("validation_error", 400);
    const removed = await removeSocialImage(campaign.data, image.data);
    // Only files uploaded to the campaign are deleted; product photos stay.
    if (removed.storage)
      await createSupabaseAdminClient()
        .storage.from(removed.storage.bucket)
        .remove([removed.storage.path])
        .catch(() => undefined);
    return { campaign: removed.campaign };
  });
}
