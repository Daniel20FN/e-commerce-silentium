import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import {
  SOCIAL_CAMPAIGN_MAX_IMAGES,
  SOCIAL_CAMPAIGN_SCOPE,
  type SocialCampaignDto,
  type SocialCampaignScope,
  type SocialCatalogImageDto,
} from "../types/social_campaign";
import type {
  SocialCampaignCreateInput,
  SocialCampaignUpdateInput,
} from "./social_campaign_schemas";
import {
  currentWeekStart,
  fromDbDate,
  toDbDate,
  weekEndOf,
} from "./social_week";

const CURRENT_CAMPAIGNS_LIMIT = 60;
const PAST_CAMPAIGNS_LIMIT = 24;
const CATALOG_IMAGES_LIMIT = 60;

export type SocialCampaignErrorCode =
  | "social_campaign_not_found"
  | "social_image_not_found"
  | "social_week_in_past"
  | "social_image_limit"
  | "social_catalog_image_unavailable"
  | "social_piece_not_found"
  | "social_piece_image_not_found"
  | "social_piece_image_limit"
  | "social_piece_not_draft"
  | "social_piece_upload_invalid"
  | "social_piece_upload_missing"
  | "unsupported_image_type"
  | "file_too_large"
  | "storage_upload_failed"
  | "social_reminders_unavailable"
  | "social_reminders_no_device"
  | "social_reminders_send_failed";

export class SocialCampaignError extends Error {
  constructor(
    public readonly code: SocialCampaignErrorCode,
    public readonly status: 404 | 409 | 422,
  ) {
    super(code);
  }
}

const campaignInclude = {
  images: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.SocialCampaignInclude;

type CampaignRecord = Prisma.SocialCampaignGetPayload<{
  include: typeof campaignInclude;
}>;

function toCampaignDto(campaign: CampaignRecord): SocialCampaignDto {
  const weekStart = fromDbDate(campaign.weekStart);
  return {
    id: campaign.id,
    name: campaign.name,
    weekStart,
    weekEnd: weekEndOf(weekStart),
    guidance: campaign.guidance,
    images: campaign.images.map((image) => ({
      id: image.id,
      source: image.source,
      publicUrl: image.publicUrl,
      fileName: image.fileName,
      catalogImageId: image.catalogImageId,
    })),
    createdAt: campaign.createdAt.toISOString(),
    updatedAt: campaign.updatedAt.toISOString(),
  };
}

/** New plans only make sense from the current Colombia week onwards. */
function assertWeekNotPast(weekStart: string, now: Date): void {
  if (weekStart < currentWeekStart(now))
    throw new SocialCampaignError("social_week_in_past", 422);
}

async function loadCampaign(
  client: Prisma.TransactionClient,
  campaignId: string,
): Promise<CampaignRecord> {
  const campaign = await client.socialCampaign.findFirst({
    where: { id: campaignId, deletedAt: null },
    include: campaignInclude,
  });
  if (!campaign)
    throw new SocialCampaignError("social_campaign_not_found", 404);
  return campaign;
}

/**
 * Current scope: this week and the following ones, soonest first. Past scope:
 * the most recent finished weeks, newest first.
 */
export async function listSocialCampaigns(
  scope: SocialCampaignScope,
  now: Date = new Date(),
): Promise<SocialCampaignDto[]> {
  const thisWeek = toDbDate(currentWeekStart(now));
  const past = scope === SOCIAL_CAMPAIGN_SCOPE.past;
  const campaigns = await prisma.socialCampaign.findMany({
    where: {
      deletedAt: null,
      weekStart: past ? { lt: thisWeek } : { gte: thisWeek },
    },
    orderBy: [{ weekStart: past ? "desc" : "asc" }, { createdAt: "asc" }],
    take: past ? PAST_CAMPAIGNS_LIMIT : CURRENT_CAMPAIGNS_LIMIT,
    include: campaignInclude,
  });
  return campaigns.map(toCampaignDto);
}

/** Campaigns of every week that overlaps the given Monday range (inclusive). */
export async function listSocialCampaignsBetween(
  fromWeekStart: string,
  toWeekStart: string,
): Promise<SocialCampaignDto[]> {
  const campaigns = await prisma.socialCampaign.findMany({
    where: {
      deletedAt: null,
      weekStart: { gte: toDbDate(fromWeekStart), lte: toDbDate(toWeekStart) },
    },
    orderBy: [{ weekStart: "asc" }, { createdAt: "asc" }],
    take: CURRENT_CAMPAIGNS_LIMIT,
    include: campaignInclude,
  });
  return campaigns.map(toCampaignDto);
}

export async function createSocialCampaign(
  input: SocialCampaignCreateInput,
  now: Date = new Date(),
): Promise<SocialCampaignDto> {
  assertWeekNotPast(input.weekStart, now);
  const campaign = await prisma.socialCampaign.create({
    data: {
      name: input.name,
      weekStart: toDbDate(input.weekStart),
      guidance: input.guidance,
    },
    include: campaignInclude,
  });
  return toCampaignDto(campaign);
}

export async function updateSocialCampaign(
  campaignId: string,
  input: SocialCampaignUpdateInput,
  now: Date = new Date(),
): Promise<SocialCampaignDto> {
  return prisma.$transaction(async (tx) => {
    const current = await loadCampaign(tx, campaignId);
    // Keeping the same week is always allowed, even once it has passed.
    if (
      input.weekStart !== undefined &&
      input.weekStart !== fromDbDate(current.weekStart)
    )
      assertWeekNotPast(input.weekStart, now);
    const campaign = await tx.socialCampaign.update({
      where: { id: campaignId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.weekStart !== undefined
          ? { weekStart: toDbDate(input.weekStart) }
          : {}),
        ...(input.guidance !== undefined ? { guidance: input.guidance } : {}),
      },
      include: campaignInclude,
    });
    return toCampaignDto(campaign);
  });
}

/** Soft delete: the campaign leaves every list but its photos stay stored. */
export async function archiveSocialCampaign(
  campaignId: string,
  now: Date = new Date(),
): Promise<string> {
  const result = await prisma.socialCampaign.updateMany({
    where: { id: campaignId, deletedAt: null },
    data: { deletedAt: now },
  });
  if (result.count === 0)
    throw new SocialCampaignError("social_campaign_not_found", 404);
  return campaignId;
}

/** Fails before any Storage write when the campaign cannot take more photos. */
export async function assertSocialCampaignAcceptsImages(
  campaignId: string,
  incoming: number,
): Promise<void> {
  const campaign = await loadCampaign(prisma, campaignId);
  if (campaign.images.length + incoming > SOCIAL_CAMPAIGN_MAX_IMAGES)
    throw new SocialCampaignError("social_image_limit", 409);
}

export interface SocialUploadedImageInput {
  bucket: string;
  path: string;
  publicUrl: string;
  fileName: string;
}

export async function addUploadedSocialImage(
  campaignId: string,
  image: SocialUploadedImageInput,
): Promise<SocialCampaignDto> {
  return prisma.$transaction(async (tx) => {
    const campaign = await loadCampaign(tx, campaignId);
    if (campaign.images.length >= SOCIAL_CAMPAIGN_MAX_IMAGES)
      throw new SocialCampaignError("social_image_limit", 409);
    await tx.socialCampaignImage.create({
      data: {
        campaignId,
        source: "upload",
        bucket: image.bucket,
        path: image.path,
        publicUrl: image.publicUrl,
        fileName: image.fileName,
        position: campaign.images.length,
      },
    });
    return toCampaignDto(await loadCampaign(tx, campaignId));
  });
}

const selectableCatalogImage = {
  status: "ready",
  deletedAt: null,
  product: { deletedAt: null },
} satisfies Prisma.CatalogImageWhereInput;

/**
 * Links ready product photos to the campaign. Photos already linked are kept
 * once; any id that is not a selectable photo rejects the whole request.
 */
export async function addCatalogSocialImages(
  campaignId: string,
  catalogImageIds: string[],
): Promise<SocialCampaignDto> {
  return prisma.$transaction(async (tx) => {
    const campaign = await loadCampaign(tx, campaignId);
    const linked = new Set(
      campaign.images.map((image) => image.catalogImageId),
    );
    const pending = catalogImageIds.filter((id) => !linked.has(id));
    const found = await tx.catalogImage.findMany({
      where: { id: { in: catalogImageIds }, ...selectableCatalogImage },
      select: { id: true, publicUrl: true, fileName: true },
    });
    if (found.length !== catalogImageIds.length)
      throw new SocialCampaignError("social_catalog_image_unavailable", 422);
    if (campaign.images.length + pending.length > SOCIAL_CAMPAIGN_MAX_IMAGES)
      throw new SocialCampaignError("social_image_limit", 409);
    const byId = new Map(found.map((image) => [image.id, image]));
    await tx.socialCampaignImage.createMany({
      data: pending.flatMap((id, index) => {
        const image = byId.get(id);
        return image
          ? [
              {
                campaignId,
                source: "catalog" as const,
                catalogImageId: id,
                publicUrl: image.publicUrl,
                fileName: image.fileName,
                position: campaign.images.length + index,
              },
            ]
          : [];
      }),
    });
    return toCampaignDto(await loadCampaign(tx, campaignId));
  });
}

export interface RemovedSocialImage {
  campaign: SocialCampaignDto;
  /** Storage object to delete; null for photos that belong to a product. */
  storage: { bucket: string; path: string } | null;
}

export async function removeSocialImage(
  campaignId: string,
  imageId: string,
): Promise<RemovedSocialImage> {
  return prisma.$transaction(async (tx) => {
    const campaign = await loadCampaign(tx, campaignId);
    const image = campaign.images.find((item) => item.id === imageId);
    if (!image) throw new SocialCampaignError("social_image_not_found", 404);
    await tx.socialCampaignImage.delete({ where: { id: imageId } });
    return {
      campaign: toCampaignDto(await loadCampaign(tx, campaignId)),
      storage:
        image.source === "upload" && image.bucket && image.path
          ? { bucket: image.bucket, path: image.path }
          : null,
    };
  });
}

/** Ready photos of live products, newest first, optionally by product name. */
export async function listSocialCatalogImages(
  search?: string,
): Promise<SocialCatalogImageDto[]> {
  const images = await prisma.catalogImage.findMany({
    where: {
      ...selectableCatalogImage,
      ...(search
        ? {
            product: {
              deletedAt: null,
              name: { contains: search, mode: "insensitive" },
            },
          }
        : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: CATALOG_IMAGES_LIMIT,
    select: {
      id: true,
      publicUrl: true,
      altText: true,
      product: { select: { name: true } },
    },
  });
  return images.map((image) => ({
    id: image.id,
    publicUrl: image.publicUrl,
    productName: image.product.name,
    altText: image.altText,
  }));
}
