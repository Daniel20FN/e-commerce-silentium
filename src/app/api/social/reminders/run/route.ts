import { isReminderRunAuthorized } from "@/domains/admin/social/services/social_reminder_auth";
import { sendDueSocialReminders } from "@/domains/admin/social/services/social_reminder_service";
import type { SocialReminderRunApiResponse } from "@/domains/admin/social/types/api_responses";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
} as const;

/**
 * Called by the scheduler every minute. Cookieless: it authenticates with
 * `SOCIAL_REMINDER_SECRET` and only ever sends the reminders that are due.
 */
export async function POST(
  request: NextRequest,
): Promise<NextResponse<SocialReminderRunApiResponse>> {
  if (
    !isReminderRunAuthorized(
      request.headers.get("authorization"),
      process.env.SOCIAL_REMINDER_SECRET,
    )
  )
    return NextResponse.json(
      { type: "unauthorized", message: "unauthorized" },
      { status: 401, headers: HEADERS },
    );
  try {
    return NextResponse.json(
      { data: await sendDueSocialReminders() },
      { headers: HEADERS },
    );
  } catch {
    console.error("social_reminder_run_failed");
    return NextResponse.json(
      { type: "service_unavailable", message: "social_unavailable" },
      { status: 503, headers: HEADERS },
    );
  }
}
