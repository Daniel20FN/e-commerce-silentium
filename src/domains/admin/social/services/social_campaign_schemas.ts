import { z } from "zod";
import {
  SOCIAL_CAMPAIGN_GUIDANCE_MAX_LENGTH,
  SOCIAL_CAMPAIGN_MAX_IMAGES,
  SOCIAL_CAMPAIGN_NAME_MAX_LENGTH,
  SOCIAL_CAMPAIGN_SCOPE_VALUES,
} from "../types/social_campaign";
import { isWeekStart } from "./social_week";

const nameSchema = z
  .string()
  .trim()
  .min(1)
  .max(SOCIAL_CAMPAIGN_NAME_MAX_LENGTH);
const weekStartSchema = z
  .string()
  .refine(isWeekStart, { error: "social_week_invalid" });
const guidanceSchema = z
  .string()
  .trim()
  .max(SOCIAL_CAMPAIGN_GUIDANCE_MAX_LENGTH);

export const socialIdSchema = z.string().trim().min(1).max(128);

export const socialCampaignsListParamsSchema = z
  .object({
    scope: z.enum(SOCIAL_CAMPAIGN_SCOPE_VALUES).default("current"),
  })
  .strict();

export const socialCampaignCreateSchema = z
  .object({
    name: nameSchema,
    weekStart: weekStartSchema,
    guidance: guidanceSchema.default(""),
  })
  .strict();

export const socialCampaignUpdateSchema = z
  .object({
    name: nameSchema.optional(),
    weekStart: weekStartSchema.optional(),
    guidance: guidanceSchema.optional(),
  })
  .strict()
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    {
      error: "validation_error",
    },
  );

export const socialCampaignCatalogImagesSchema = z
  .object({
    catalogImageIds: z
      .array(socialIdSchema)
      .min(1)
      .max(SOCIAL_CAMPAIGN_MAX_IMAGES)
      .transform((ids) => [...new Set(ids)]),
  })
  .strict();

export const socialCatalogImagesListParamsSchema = z
  .object({
    search: z.string().trim().max(80).optional(),
  })
  .strict();

export type SocialCampaignCreateInput = z.output<
  typeof socialCampaignCreateSchema
>;
export type SocialCampaignUpdateInput = z.output<
  typeof socialCampaignUpdateSchema
>;
