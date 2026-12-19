import { listSocialCampaignsBetween } from "@/domains/admin/social/services/social_campaign_service";
import {
  addDays,
  currentWeekStart,
  isIsoDate,
  weekStartOf,
} from "@/domains/admin/social/services/social_week";
import { z } from "zod";
import { defineReadTool } from "../mcp_tool_types";

const MAX_WEEKS = 8;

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
];
