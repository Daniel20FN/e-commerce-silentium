export const SOCIAL_IMAGE_SOURCE = {
  upload: "upload",
  catalog: "catalog",
} as const;

export type SocialImageSource =
  (typeof SOCIAL_IMAGE_SOURCE)[keyof typeof SOCIAL_IMAGE_SOURCE];

export const SOCIAL_CAMPAIGN_SCOPE = {
  current: "current",
  past: "past",
} as const;

export type SocialCampaignScope =
  (typeof SOCIAL_CAMPAIGN_SCOPE)[keyof typeof SOCIAL_CAMPAIGN_SCOPE];

export const SOCIAL_CAMPAIGN_SCOPE_VALUES = Object.values(
  SOCIAL_CAMPAIGN_SCOPE,
);

export const SOCIAL_CAMPAIGN_NAME_MAX_LENGTH = 80;
export const SOCIAL_CAMPAIGN_GUIDANCE_MAX_LENGTH = 1000;
export const SOCIAL_CAMPAIGN_MAX_IMAGES = 30;
/** Weeks offered when planning: the current one and the following ones. */
export const SOCIAL_CAMPAIGN_WEEK_OPTIONS = 9;

export interface SocialCampaignImageDto {
  id: string;
  source: SocialImageSource;
  publicUrl: string;
  fileName: string;
  /** Null for uploads and for catalog photos whose original was removed. */
  catalogImageId: string | null;
}

export interface SocialCampaignDto {
  id: string;
  name: string;
  /** Monday of the campaign week, `YYYY-MM-DD` in the Colombia calendar. */
  weekStart: string;
  /** Sunday of the campaign week, `YYYY-MM-DD`. */
  weekEnd: string;
  guidance: string;
  images: SocialCampaignImageDto[];
  createdAt: string;
  updatedAt: string;
}

/** A ready product photo that can be added to a campaign. */
export interface SocialCatalogImageDto {
  id: string;
  publicUrl: string;
  productName: string;
  altText: string;
}
