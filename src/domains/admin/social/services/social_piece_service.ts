import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import {
  SOCIAL_PIECE_MAX_IMAGES,
  SOCIAL_PIECE_STATUS,
  type SocialPieceDto,
} from "../types/social_piece";
import { SocialCampaignError } from "./social_campaign_service";
import { monthGridRange } from "./social_month";
import type {
  SocialPieceCreateInput,
  SocialPieceUpdateInput,
} from "./social_piece_schemas";
import { fromDbDate, toDbDate } from "./social_week";

const MONTH_PIECES_LIMIT = 200;

const pieceInclude = {
  images: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.SocialPieceInclude;

type PieceRecord = Prisma.SocialPieceGetPayload<{
  include: typeof pieceInclude;
}>;

function toPieceDto(piece: PieceRecord): SocialPieceDto {
  return {
    id: piece.id,
    type: piece.type,
    status: piece.status,
    title: piece.title,
    caption: piece.caption,
    scheduledDate: fromDbDate(piece.scheduledDate),
    scheduledTime: piece.scheduledTime,
    images: piece.images.map((image) => ({
      id: image.id,
      publicUrl: image.publicUrl,
      fileName: image.fileName,
    })),
    publishedAt: piece.publishedAt?.toISOString() ?? null,
    createdAt: piece.createdAt.toISOString(),
    updatedAt: piece.updatedAt.toISOString(),
  };
}

async function loadPiece(
  client: Prisma.TransactionClient,
  pieceId: string,
): Promise<PieceRecord> {
  const piece = await client.socialPiece.findFirst({
    where: { id: pieceId, deletedAt: null },
    include: pieceInclude,
  });
  if (!piece) throw new SocialCampaignError("social_piece_not_found", 404);
  return piece;
}

export async function getSocialPiece(pieceId: string): Promise<SocialPieceDto> {
  return toPieceDto(await loadPiece(prisma, pieceId));
}

/** Pieces planned on any day visible in the month grid, in calendar order. */
export async function listSocialPiecesForMonth(
  month: string,
): Promise<SocialPieceDto[]> {
  const range = monthGridRange(month);
  const pieces = await prisma.socialPiece.findMany({
    where: {
      deletedAt: null,
      scheduledDate: { gte: toDbDate(range.from), lte: toDbDate(range.to) },
    },
    orderBy: [
      { scheduledDate: "asc" },
      { scheduledTime: "asc" },
      { createdAt: "asc" },
    ],
    take: MONTH_PIECES_LIMIT,
    include: pieceInclude,
  });
  return pieces.map(toPieceDto);
}

export async function createSocialPiece(
  input: SocialPieceCreateInput,
): Promise<SocialPieceDto> {
  const piece = await prisma.socialPiece.create({
    data: {
      type: input.type,
      title: input.title,
      caption: input.caption,
      scheduledDate: toDbDate(input.scheduledDate),
      scheduledTime: input.scheduledTime,
    },
    include: pieceInclude,
  });
  return toPieceDto(piece);
}

/**
 * Edits a piece. Marking it as published records when; moving it back to
 * another status clears that moment.
 */
export async function updateSocialPiece(
  pieceId: string,
  input: SocialPieceUpdateInput,
  now: Date = new Date(),
): Promise<SocialPieceDto> {
  return prisma.$transaction(async (tx) => {
    const current = await loadPiece(tx, pieceId);
    const published = input.status === SOCIAL_PIECE_STATUS.published;
    const rescheduled =
      (input.scheduledDate !== undefined &&
        input.scheduledDate !== fromDbDate(current.scheduledDate)) ||
      (input.scheduledTime !== undefined &&
        input.scheduledTime !== current.scheduledTime);
    const piece = await tx.socialPiece.update({
      where: { id: pieceId },
      data: {
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.caption !== undefined ? { caption: input.caption } : {}),
        ...(input.scheduledDate !== undefined
          ? { scheduledDate: toDbDate(input.scheduledDate) }
          : {}),
        ...(input.scheduledTime !== undefined
          ? { scheduledTime: input.scheduledTime }
          : {}),
        // A piece moved to another moment is announced again.
        ...(rescheduled ? { reminderSentAt: null } : {}),
        ...(input.status !== undefined
          ? {
              status: input.status,
              publishedAt: published ? (current.publishedAt ?? now) : null,
            }
          : {}),
      },
      include: pieceInclude,
    });
    return toPieceDto(piece);
  });
}

/** Soft delete: the piece leaves the calendar but its images stay stored. */
export async function archiveSocialPiece(
  pieceId: string,
  now: Date = new Date(),
): Promise<string> {
  const result = await prisma.socialPiece.updateMany({
    where: { id: pieceId, deletedAt: null },
    data: { deletedAt: now },
  });
  if (result.count === 0)
    throw new SocialCampaignError("social_piece_not_found", 404);
  return pieceId;
}

/** Fails before any Storage write when the piece cannot take more images. */
export async function assertSocialPieceAcceptsImage(
  pieceId: string,
): Promise<void> {
  const piece = await loadPiece(prisma, pieceId);
  if (piece.images.length >= SOCIAL_PIECE_MAX_IMAGES)
    throw new SocialCampaignError("social_piece_image_limit", 409);
}

export interface SocialPieceImageInput {
  bucket: string;
  path: string;
  publicUrl: string;
  fileName: string;
}

/** Appends an image; upload order is the order it will be published in. */
export async function addSocialPieceImage(
  pieceId: string,
  image: SocialPieceImageInput,
): Promise<SocialPieceDto> {
  return prisma.$transaction(async (tx) => {
    const piece = await loadPiece(tx, pieceId);
    // Registering the same stored file twice is a retry, not a new image.
    if (piece.images.some((item) => item.path === image.path))
      return toPieceDto(piece);
    if (piece.images.length >= SOCIAL_PIECE_MAX_IMAGES)
      throw new SocialCampaignError("social_piece_image_limit", 409);
    const lastPosition = piece.images.at(-1)?.position ?? -1;
    await tx.socialPieceImage.create({
      data: { pieceId, ...image, position: lastPosition + 1 },
    });
    return toPieceDto(await loadPiece(tx, pieceId));
  });
}

export interface SocialPieceStorageObject {
  bucket: string;
  path: string;
}

export interface RemovedSocialPieceImage {
  piece: SocialPieceDto;
  storage: SocialPieceStorageObject;
}

export async function removeSocialPieceImage(
  pieceId: string,
  imageId: string,
): Promise<RemovedSocialPieceImage> {
  return prisma.$transaction(async (tx) => {
    const piece = await loadPiece(tx, pieceId);
    const image = piece.images.find((item) => item.id === imageId);
    if (!image)
      throw new SocialCampaignError("social_piece_image_not_found", 404);
    await tx.socialPieceImage.delete({ where: { id: imageId } });
    return {
      piece: toPieceDto(await loadPiece(tx, pieceId)),
      storage: { bucket: image.bucket, path: image.path },
    };
  });
}
