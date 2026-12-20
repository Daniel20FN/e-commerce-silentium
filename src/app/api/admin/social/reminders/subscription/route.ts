import {
  socialReminderSubscribeSchema,
  socialReminderUnsubscribeSchema,
} from "@/domains/admin/social/services/social_reminder_schemas";
import {
  getSocialReminderConfig,
  removeSocialReminderSubscription,
  saveSocialReminderSubscription,
} from "@/domains/admin/social/services/social_reminder_service";
import {
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import type {
  SocialReminderConfigApiResponse,
  SocialReminderSubscriptionApiResponse,
} from "@/domains/admin/social/types/api_responses";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET(
  request: NextRequest,
): Promise<NextResponse<SocialReminderConfigApiResponse>> {
  return socialRoute(request, () => Promise.resolve(getSocialReminderConfig()));
}

export function POST(
  request: NextRequest,
): Promise<NextResponse<SocialReminderSubscriptionApiResponse>> {
  return socialRoute(
    request,
    async (user) => {
      const input = socialReminderSubscribeSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!input.success) throw new SocialRouteError("validation_error", 400);
      await saveSocialReminderSubscription(user.id, input.data);
      return { subscribed: true };
    },
    { jsonBody: true },
  );
}

export function DELETE(
  request: NextRequest,
): Promise<NextResponse<SocialReminderSubscriptionApiResponse>> {
  return socialRoute(
    request,
    async (user) => {
      const input = socialReminderUnsubscribeSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!input.success) throw new SocialRouteError("validation_error", 400);
      await removeSocialReminderSubscription(user.id, input.data.endpoint);
      return { subscribed: false };
    },
    { jsonBody: true },
  );
}
