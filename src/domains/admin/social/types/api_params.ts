import type { SocialCampaignScope } from "./social_campaign";

export interface SocialCampaignsListParams {
  scope?: SocialCampaignScope;
}

export interface SocialCampaignCreateParams {
  name: string;
  weekStart: string;
  guidance: string;
}

export type SocialCampaignUpdateParams = Partial<SocialCampaignCreateParams>;

export interface SocialCampaignCatalogImagesParams {
  catalogImageIds: string[];
}

export interface SocialCatalogImagesListParams {
  search?: string;
}
