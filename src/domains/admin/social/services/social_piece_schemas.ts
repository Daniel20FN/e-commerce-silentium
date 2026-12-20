import { z } from "zod";
import {
  SOCIAL_PIECE_CAPTION_MAX_LENGTH,
  SOCIAL_PIECE_STATUS_VALUES,
  SOCIAL_PIECE_TITLE_MAX_LENGTH,
  SOCIAL_PIECE_TYPE_VALUES,
} from "../types/social_piece";
import { isClockTime, isIsoDate, isMonth } from "./social_month";

const titleSchema = z.string().trim().min(1).max(SOCIAL_PIECE_TITLE_MAX_LENGTH);
const captionSchema = z.string().trim().max(SOCIAL_PIECE_CAPTION_MAX_LENGTH);
const dateSchema = z.string().refine(isIsoDate, { error: "validation_error" });
const timeSchema = z
  .string()
  .refine(isClockTime, { error: "validation_error" });

export const socialPiecesListParamsSchema = z
  .object({
    /** `YYYY-MM`; the current Colombia month when omitted. */
    month: z.string().refine(isMonth, { error: "validation_error" }).optional(),
  })
  .strict();

export const socialPieceCreateSchema = z
  .object({
    type: z.enum(SOCIAL_PIECE_TYPE_VALUES),
    title: titleSchema,
    caption: captionSchema.default(""),
    scheduledDate: dateSchema,
    scheduledTime: timeSchema,
  })
  .strict();

export const socialPieceUpdateSchema = z
  .object({
    type: z.enum(SOCIAL_PIECE_TYPE_VALUES).optional(),
    status: z.enum(SOCIAL_PIECE_STATUS_VALUES).optional(),
    title: titleSchema.optional(),
    caption: captionSchema.optional(),
    scheduledDate: dateSchema.optional(),
    scheduledTime: timeSchema.optional(),
  })
  .strict()
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    { error: "validation_error" },
  );

export type SocialPieceCreateInput = z.output<typeof socialPieceCreateSchema>;
export type SocialPieceUpdateInput = z.output<typeof socialPieceUpdateSchema>;
