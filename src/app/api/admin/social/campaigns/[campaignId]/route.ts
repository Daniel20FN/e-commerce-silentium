import {
  socialCampaignUpdateSchema,
  socialIdSchema,
} from "@/domains/admin/social/services/social_campaign_schemas";
import {
  archiveSocialCampaign,
  updateSocialCampaign,
} from "@/domains/admin/social/services/social_campaign_service";
import {
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import type {
  SocialCampaignApiResponse,
  SocialCampaignArchiveApiResponse,
} from "@/domains/admin/social/types/api_responses";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ campaignId: string }>;
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext,
): Promise<NextResponse<SocialCampaignApiResponse>> {
  const { campaignId } = await params;
  return socialRoute(
    request,
    async () => {
      const id = socialIdSchema.safeParse(campaignId);
      const input = socialCampaignUpdateSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!id.success || !input.success)
        throw new SocialRouteError("validation_error", 400);
      return { campaign: await updateSocialCampaign(id.data, input.data) };
    },
    { jsonBody: true },
  );
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext,
): Promise<NextResponse<SocialCampaignArchiveApiResponse>> {
  const { campaignId } = await params;
  return socialRoute(request, async () => {
    const id = socialIdSchema.safeParse(campaignId);
    if (!id.success) throw new SocialRouteError("validation_error", 400);
    return { id: await archiveSocialCampaign(id.data) };
  });
}
