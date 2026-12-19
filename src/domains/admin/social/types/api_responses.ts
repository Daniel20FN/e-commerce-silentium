import type { ApiResponse } from "@/types/api-service/api_response";
import type {
  SocialCampaignDto,
  SocialCatalogImageDto,
} from "./social_campaign";

export interface SocialCampaignsListApiResponseData {
  campaigns: SocialCampaignDto[];
  /** Selectable weeks (Mondays, `YYYY-MM-DD`), starting with the current one. */
  weekOptions: string[];
}

export interface SocialCampaignApiResponseData {
  campaign: SocialCampaignDto;
}

export interface SocialCampaignArchiveApiResponseData {
  id: string;
}

export interface SocialCatalogImagesApiResponseData {
  images: SocialCatalogImageDto[];
}

export type SocialCampaignsListApiResponse =
  ApiResponse<SocialCampaignsListApiResponseData>;
export type SocialCampaignApiResponse =
  ApiResponse<SocialCampaignApiResponseData>;
export type SocialCampaignArchiveApiResponse =
  ApiResponse<SocialCampaignArchiveApiResponseData>;
export type SocialCatalogImagesApiResponse =
  ApiResponse<SocialCatalogImagesApiResponseData>;
