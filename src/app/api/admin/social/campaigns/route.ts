import {
  socialCampaignCreateSchema,
  socialCampaignsListParamsSchema,
} from "@/domains/admin/social/services/social_campaign_schemas";
import {
  createSocialCampaign,
  listSocialCampaigns,
} from "@/domains/admin/social/services/social_campaign_service";
import {
  readQueryParams,
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import { upcomingWeekStarts } from "@/domains/admin/social/services/social_week";
import type {
  SocialCampaignApiResponse,
  SocialCampaignsListApiResponse,
} from "@/domains/admin/social/types/api_responses";
import { SOCIAL_CAMPAIGN_WEEK_OPTIONS } from "@/domains/admin/social/types/social_campaign";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET(
  request: NextRequest,
): Promise<NextResponse<SocialCampaignsListApiResponse>> {
  return socialRoute(request, async () => {
    const params = socialCampaignsListParamsSchema.safeParse(
      readQueryParams(request),
    );
    if (!params.success) throw new SocialRouteError("validation_error", 400);
    const now = new Date();
    return {
      campaigns: await listSocialCampaigns(params.data.scope, now),
      weekOptions: upcomingWeekStarts(now, SOCIAL_CAMPAIGN_WEEK_OPTIONS),
    };
  });
}

export function POST(
  request: NextRequest,
): Promise<NextResponse<SocialCampaignApiResponse>> {
  return socialRoute(
    request,
    async () => {
      const input = socialCampaignCreateSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!input.success) throw new SocialRouteError("validation_error", 400);
      return { campaign: await createSocialCampaign(input.data) };
    },
    { jsonBody: true, successStatus: 201 },
  );
}
