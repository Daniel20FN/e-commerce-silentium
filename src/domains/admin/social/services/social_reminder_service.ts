import { getDictionary } from "@/dictionary/services/get-dictionary";
import { prisma } from "@/lib/prisma";
import "server-only";
import { SOCIAL_PIECE_STATUS } from "../types/social_piece";
import {
  SOCIAL_REMINDER_MAX_DEVICES,
  type SocialReminderConfigDto,
  type SocialReminderRunDto,
} from "../types/social_reminder";
import { SocialCampaignError } from "./social_campaign_service";
import { clockLabel } from "./social_copy";
import {
  sendSocialPush,
  SOCIAL_PUSH_RESULT,
  socialPushPublicKey,
  type SocialPushMessage,
  type SocialPushSender,
  type SocialPushTarget,
} from "./social_push";
import type { SocialReminderSubscribeInput } from "./social_reminder_schemas";
import { isReminderDue, reminderDateWindow } from "./social_reminder_time";
import { fromDbDate, toDbDate } from "./social_week";

const PANEL_SOCIAL_PATH = "/admin/redes";
/** Query value the calendar reads to open that piece straight away. */
export const SOCIAL_REMINDER_PIECE_PARAM = "pieza";

export function getSocialReminderConfig(): SocialReminderConfigDto {
  const publicKey = socialPushPublicKey();
  return { available: publicKey !== null, publicKey };
}

/**
 * Registers a device for the signed-in person. A device that was registered
 * by someone else on a shared browser moves to whoever turned it on last.
 */
export async function saveSocialReminderSubscription(
  userId: string,
  input: SocialReminderSubscribeInput,
): Promise<void> {
  if (!socialPushPublicKey())
    throw new SocialCampaignError("social_reminders_unavailable", 422);
  await prisma.$transaction(async (tx) => {
    await tx.socialPushSubscription.upsert({
      where: { endpoint: input.endpoint },
      create: { userId, ...input },
      update: { userId, p256dh: input.p256dh, auth: input.auth },
    });
    const extra = await tx.socialPushSubscription.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: SOCIAL_REMINDER_MAX_DEVICES,
      select: { id: true },
    });
    if (extra.length > 0)
      await tx.socialPushSubscription.deleteMany({
        where: { id: { in: extra.map((item) => item.id) } },
      });
  });
}

export async function removeSocialReminderSubscription(
  userId: string,
  endpoint: string,
): Promise<void> {
  await prisma.socialPushSubscription.deleteMany({
    where: { userId, endpoint },
  });
}

/** Only people who can still open the panel get reminders. */
function activeAdminTargets(userId?: string): Promise<SocialPushTarget[]> {
  return prisma.socialPushSubscription.findMany({
    where: {
      ...(userId ? { userId } : {}),
      user: { status: "active", role: { in: ["admin", "super_admin"] } },
    },
    select: { endpoint: true, p256dh: true, auth: true },
  });
}

interface FanOutResult {
  delivered: number;
  removed: number;
}

async function fanOut(
  targets: SocialPushTarget[],
  message: SocialPushMessage,
  send: SocialPushSender,
  now: Date,
): Promise<FanOutResult> {
  const results = await Promise.all(
    targets.map(async (target) => ({
      endpoint: target.endpoint,
      result: await send(target, message),
    })),
  );
  const endpointsWith = (wanted: string): string[] =>
    results
      .filter((item) => item.result === wanted)
      .map((item) => item.endpoint);
  const delivered = endpointsWith(SOCIAL_PUSH_RESULT.delivered);
  const gone = endpointsWith(SOCIAL_PUSH_RESULT.gone);
  if (delivered.length > 0)
    await prisma.socialPushSubscription.updateMany({
      where: { endpoint: { in: delivered } },
      data: { lastSuccessAt: now },
    });
  if (gone.length > 0)
    await prisma.socialPushSubscription.deleteMany({
      where: { endpoint: { in: gone } },
    });
  return { delivered: delivered.length, removed: gone.length };
}

/** Sends a sample notification to the devices of the person who asked. */
export async function sendSocialReminderTest(
  userId: string,
  now: Date = new Date(),
  send: SocialPushSender = sendSocialPush,
): Promise<number> {
  if (!socialPushPublicKey())
    throw new SocialCampaignError("social_reminders_unavailable", 422);
  const copy = getDictionary("es").admin.social.reminders.notification;
  const targets = await activeAdminTargets(userId);
  if (targets.length === 0)
    throw new SocialCampaignError("social_reminders_no_device", 409);
  const outcome = await fanOut(
    targets,
    {
      title: copy.testTitle,
      body: copy.testBody,
      url: PANEL_SOCIAL_PATH,
      tag: "social-reminder-test",
    },
    send,
    now,
  );
  if (outcome.delivered === 0)
    throw new SocialCampaignError("social_reminders_send_failed", 422);
  return outcome.delivered;
}

/**
 * Announces every piece that is due in ten minutes and has not been
 * published. Each piece is claimed before sending, so overlapping runs never
 * notify twice.
 */
export async function sendDueSocialReminders(
  now: Date = new Date(),
  send: SocialPushSender = sendSocialPush,
): Promise<SocialReminderRunDto> {
  const run: SocialReminderRunDto = { pieces: 0, delivered: 0, removed: 0 };
  if (!socialPushPublicKey()) return run;
  const window = reminderDateWindow(now);
  const candidates = await prisma.socialPiece.findMany({
    where: {
      deletedAt: null,
      reminderSentAt: null,
      status: { not: SOCIAL_PIECE_STATUS.published },
      scheduledDate: { gte: toDbDate(window.from), lte: toDbDate(window.to) },
    },
    select: {
      id: true,
      type: true,
      status: true,
      title: true,
      scheduledDate: true,
      scheduledTime: true,
    },
  });
  const due = candidates.filter((piece) =>
    isReminderDue(fromDbDate(piece.scheduledDate), piece.scheduledTime, now),
  );
  if (due.length === 0) return run;
  // With no device listening yet, leave the pieces unclaimed: whoever turns
  // reminders on in the next minutes still gets them.
  if ((await activeAdminTargets()).length === 0) return run;

  const social = getDictionary("es").admin.social;
  const copy = social.reminders.notification;
  for (const piece of due) {
    const claimed = await prisma.socialPiece.updateMany({
      where: { id: piece.id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });
    if (claimed.count === 0) continue;
    // Read after the claim: someone may have just turned reminders on or off.
    const targets = await activeAdminTargets();
    const body = (
      piece.status === SOCIAL_PIECE_STATUS.draft ? copy.bodyDraft : copy.body
    )
      .replace("{type}", social.calendar.types[piece.type])
      .replace("{time}", clockLabel(piece.scheduledTime));
    const outcome = await fanOut(
      targets,
      {
        title: copy.title.replace("{title}", piece.title),
        body,
        url: `${PANEL_SOCIAL_PATH}?${SOCIAL_REMINDER_PIECE_PARAM}=${encodeURIComponent(piece.id)}`,
        tag: `social-piece-${piece.id}`,
      },
      send,
      now,
    );
    run.pieces += 1;
    run.delivered += outcome.delivered;
    run.removed += outcome.removed;
  }
  return run;
}
