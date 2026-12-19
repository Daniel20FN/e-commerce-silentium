import { socialCatalogImagesListParamsSchema } from "@/domains/admin/social/services/social_campaign_schemas";
import { listSocialCatalogImages } from "@/domains/admin/social/services/social_campaign_service";
import {
  readQueryParams,
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import type { SocialCatalogImagesApiResponse } from "@/domains/admin/social/types/api_responses";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET(
  request: NextRequest,
): Promise<NextResponse<SocialCatalogImagesApiResponse>> {
  return socialRoute(request, async () => {
    const params = socialCatalogImagesListParamsSchema.safeParse(
      readQueryParams(request),
    );
    if (!params.success) throw new SocialRouteError("validation_error", 400);
    return { images: await listSocialCatalogImages(params.data.search) };
  });
}
