import type { ApiResponse } from "@/types/api-service/api_response";
import type {
  SocialCampaignDto,
  SocialCatalogImageDto,
} from "./social_campaign";
import type { SocialPieceDto } from "./social_piece";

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

export interface SocialPiecesListApiResponseData {
  /** Month shown, `YYYY-MM`. */
  month: string;
  /** Today in the Colombia calendar, `YYYY-MM-DD`. */
  today: string;
  pieces: SocialPieceDto[];
}

export interface SocialPieceApiResponseData {
  piece: SocialPieceDto;
}

export interface SocialPieceArchiveApiResponseData {
  id: string;
}

export type SocialPiecesListApiResponse =
  ApiResponse<SocialPiecesListApiResponseData>;
export type SocialPieceApiResponse = ApiResponse<SocialPieceApiResponseData>;
export type SocialPieceArchiveApiResponse =
  ApiResponse<SocialPieceArchiveApiResponseData>;
