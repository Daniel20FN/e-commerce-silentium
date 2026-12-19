import {
  socialCampaignCatalogImagesSchema,
  socialIdSchema,
} from "@/domains/admin/social/services/social_campaign_schemas";
import { addCatalogSocialImages } from "@/domains/admin/social/services/social_campaign_service";
import {
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import type { SocialCampaignApiResponse } from "@/domains/admin/social/types/api_responses";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> },
): Promise<NextResponse<SocialCampaignApiResponse>> {
  const { campaignId } = await params;
  return socialRoute(
    request,
    async () => {
      const id = socialIdSchema.safeParse(campaignId);
      const input = socialCampaignCatalogImagesSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!id.success || !input.success)
        throw new SocialRouteError("validation_error", 400);
      return {
        campaign: await addCatalogSocialImages(
          id.data,
          input.data.catalogImageIds,
        ),
      };
    },
    { jsonBody: true },
  );
}
