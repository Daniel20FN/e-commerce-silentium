import {
  listSocialCampaignsBetween,
  SocialCampaignError,
} from "@/domains/admin/social/services/social_campaign_service";
import {
  currentMonth,
  isMonth,
} from "@/domains/admin/social/services/social_month";
import { socialPieceCreateSchema } from "@/domains/admin/social/services/social_piece_schemas";
import {
  archiveSocialPiece,
  createSocialPiece,
  getSocialPiece,
  listSocialPiecesForMonth,
  removeSocialPieceImage,
  updateSocialPiece,
} from "@/domains/admin/social/services/social_piece_service";
import {
  completeSocialPieceUpload,
  prepareSocialPieceUpload,
  SOCIAL_PIECE_UPLOAD_MAX_BYTES,
} from "@/domains/admin/social/services/social_piece_upload";
import {
  addDays,
  currentWeekStart,
  isIsoDate,
  weekStartOf,
} from "@/domains/admin/social/services/social_week";
import {
  SOCIAL_PIECE_STATUS,
  type SocialPieceDto,
} from "@/domains/admin/social/types/social_piece";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";
import { McpToolError } from "../mcp_errors";
import { defineReadTool, defineWriteTool } from "../mcp_tool_types";

const MAX_WEEKS = 8;

const pieceId = z.string().trim().min(1).max(128);
const pieceFields = socialPieceCreateSchema.shape;

const PIECE_RULES =
  "A piece is one story set or one feed post of the publishing calendar: final images in publishing order, a Colombia date (YYYY-MM-DD) and time (HH:MM, 24 h), and the caption. The panel never publishes: a person downloads the images and posts them by hand.";

/** Social services report failures with an HTTP-like status; map it once. */
async function social<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof SocialCampaignError)
      throw new McpToolError(
        error.status === 404
          ? "not_found"
          : error.status === 409
            ? "conflict"
            : "validation_error",
        error.code,
      );
    throw error;
  }
}

/**
 * Agents only work on drafts: once a person approved or published a piece,
 * its content is theirs to change in the panel.
 */
async function draftPiece(id: string): Promise<SocialPieceDto> {
  const piece = await social(() => getSocialPiece(id));
  if (piece.status !== SOCIAL_PIECE_STATUS.draft)
    throw new McpToolError("invalid_state", "social_piece_not_draft");
  return piece;
}

function pieceResult(piece: SocialPieceDto) {
  return {
    id: piece.id,
    type: piece.type,
    status: piece.status,
    title: piece.title,
    caption: piece.caption,
    scheduledDate: piece.scheduledDate,
    scheduledTime: piece.scheduledTime,
    images: piece.images.map((image, index) => ({
      id: image.id,
      position: index + 1,
      url: image.publicUrl,
    })),
  };
}

export const socialTools = [
  defineReadTool({
    name: "social_list_campaigns",
    group: "social",
    title: "List social media campaigns",
    description:
      "Returns the social media campaigns planned in the admin panel for one or more weeks (Colombia calendar, Monday to Sunday): name, the owner's written guidance and the public URL of every photo, uploaded or chosen from a product. Use it to decide what to prepare for Instagram that week. weekOf accepts any date of the first week (YYYY-MM-DD) and defaults to the current week. Planning data only: it never publishes or schedules anything.",
    inputSchema: z.object({
      weekOf: z
        .string()
        .refine(isIsoDate, { error: "Use a YYYY-MM-DD date." })
        .optional(),
      weeks: z.number().int().min(1).max(MAX_WEEKS).default(1),
    }),
    handler: async (input) => {
      const fromWeekStart = input.weekOf
        ? weekStartOf(input.weekOf)
        : currentWeekStart(new Date());
      const toWeekStart = addDays(fromWeekStart, (input.weeks - 1) * 7);
      const campaigns = await listSocialCampaignsBetween(
        fromWeekStart,
        toWeekStart,
      );
      return {
        fromWeekStart,
        toWeekEnd: addDays(toWeekStart, 6),
        campaigns: campaigns.map((campaign) => ({
          id: campaign.id,
          name: campaign.name,
          weekStart: campaign.weekStart,
          weekEnd: campaign.weekEnd,
          guidance: campaign.guidance,
          photos: campaign.images.map((image) => ({
            url: image.publicUrl,
            fileName: image.fileName,
            source: image.source,
          })),
        })),
      };
    },
  }),
  defineReadTool({
    name: "social_list_pieces",
    group: "social",
    title: "List calendar pieces",
    description: `Returns the pieces of the publishing calendar for one month (YYYY-MM, default: current Colombia month), including the days of adjacent weeks shown in the month grid. ${PIECE_RULES} Use it before preparing content so nothing already planned is repeated.`,
    inputSchema: z.object({
      month: z
        .string()
        .refine(isMonth, { error: "Use a YYYY-MM month." })
        .optional(),
    }),
    handler: async (input) => {
      const month = input.month ?? currentMonth(new Date());
      const pieces = await listSocialPiecesForMonth(month);
      return { month, pieces: pieces.map(pieceResult) };
    },
  }),
  defineWriteTool({
    name: "social_create_piece",
    group: "social",
    title: "Create calendar piece (draft)",
    description: `Creates a piece as a draft. ${PIECE_RULES} type is "story" or "post"; stories take an empty caption. Add its images afterwards with social_prepare_piece_image. A person approves it in the panel; this tool cannot approve or publish.`,
    destructive: false,
    inputSchema: z.strictObject({
      type: pieceFields.type,
      title: pieceFields.title,
      caption: pieceFields.caption,
      scheduledDate: pieceFields.scheduledDate,
      scheduledTime: pieceFields.scheduledTime,
    }),
    handler: async (input) =>
      pieceResult(await social(() => createSocialPiece(input))),
  }),
  defineWriteTool({
    name: "social_update_piece",
    group: "social",
    title: "Update draft piece",
    description:
      "Changes the title, caption, type, date or time of a piece that is still a draft. Pieces a person already approved or published cannot be changed from here, and the status is never changed by this tool.",
    destructive: false,
    idempotent: true,
    inputSchema: z
      .strictObject({
        pieceId,
        type: pieceFields.type.optional(),
        title: pieceFields.title.optional(),
        caption: z.string().trim().max(2200).optional(),
        scheduledDate: pieceFields.scheduledDate.optional(),
        scheduledTime: pieceFields.scheduledTime.optional(),
      })
      .refine(
        (input) =>
          Object.entries(input).some(
            ([key, field]) => key !== "pieceId" && field !== undefined,
          ),
        { error: "Send at least one field to change." },
      ),
    handler: async ({ pieceId: id, ...fields }) => {
      await draftPiece(id);
      return pieceResult(await social(() => updateSocialPiece(id, fields)));
    },
  }),
  defineWriteTool({
    name: "social_prepare_piece_image",
    group: "social",
    title: "Prepare piece image upload",
    description: `Reserves the next image of a draft piece and returns { uploadPath, signedUrl }. Send the file bytes to signedUrl with an HTTP PUT outside MCP (header Content-Type set to contentType), then call social_complete_piece_image with the same uploadPath. Upload images one at a time, in publishing order. Allowed: JPEG, PNG or WebP up to ${SOCIAL_PIECE_UPLOAD_MAX_BYTES / (1024 * 1024)} MB; the file is stored untouched. The resulting URL is public.`,
    destructive: false,
    inputSchema: z.strictObject({
      pieceId,
      fileName: z.string().trim().min(1).max(200),
      contentType: z.string().trim().max(100),
      sizeBytes: z.number().int().positive(),
    }),
    handler: async ({ pieceId: id, ...request }) => {
      await draftPiece(id);
      return social(() => prepareSocialPieceUpload(id, request));
    },
  }),
  defineWriteTool({
    name: "social_complete_piece_image",
    group: "social",
    title: "Complete piece image upload",
    description:
      "Adds to the piece the image uploaded to the signedUrl from social_prepare_piece_image, after checking the stored file is a real image within the size limit. Repeating the call for the same uploadPath does not add it twice.",
    destructive: false,
    idempotent: true,
    inputSchema: z.strictObject({
      pieceId,
      uploadPath: z.string().trim().min(1).max(400),
    }),
    handler: async ({ pieceId: id, uploadPath }) => {
      await draftPiece(id);
      return pieceResult(
        await social(() => completeSocialPieceUpload(id, uploadPath)),
      );
    },
  }),
  defineWriteTool({
    name: "social_remove_piece_image",
    group: "social",
    title: "Remove image from draft piece",
    description:
      "Removes one image from a draft piece and deletes its stored file. Use the image id from social_list_pieces.",
    destructive: true,
    inputSchema: z.strictObject({ pieceId, imageId: pieceId }),
    handler: async ({ pieceId: id, imageId }) => {
      await draftPiece(id);
      const removed = await social(() => removeSocialPieceImage(id, imageId));
      await createSupabaseAdminClient()
        .storage.from(removed.storage.bucket)
        .remove([removed.storage.path])
        .catch(() => undefined);
      return pieceResult(removed.piece);
    },
  }),
  defineWriteTool({
    name: "social_archive_piece",
    group: "social",
    title: "Remove draft piece from the calendar",
    description:
      "Removes a draft piece from the calendar. Pieces a person already approved or published cannot be removed from here.",
    destructive: true,
    inputSchema: z.strictObject({ pieceId }),
    handler: async ({ pieceId: id }) => {
      await draftPiece(id);
      return { id: await social(() => archiveSocialPiece(id)) };
    },
  }),
];
