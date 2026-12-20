import { sendSocialReminderTest } from "@/domains/admin/social/services/social_reminder_service";
import { socialRoute } from "@/domains/admin/social/services/social_route";
import type { SocialReminderTestApiResponse } from "@/domains/admin/social/types/api_responses";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export function POST(
  request: NextRequest,
): Promise<NextResponse<SocialReminderTestApiResponse>> {
  return socialRoute(request, async (user) => ({
    delivered: await sendSocialReminderTest(user.id),
  }));
}
