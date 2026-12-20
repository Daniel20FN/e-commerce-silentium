import type { SocialCampaignScope } from "./social_campaign";
import type { SocialPieceStatus, SocialPieceType } from "./social_piece";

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

export interface SocialPiecesListParams {
  /** `YYYY-MM`; the current Colombia month when omitted. */
  month?: string;
}

export interface SocialPieceCreateParams {
  type: SocialPieceType;
  title: string;
  caption: string;
  scheduledDate: string;
  scheduledTime: string;
}

export interface SocialPieceUpdateParams
  extends Partial<SocialPieceCreateParams> {
  status?: SocialPieceStatus;
}

/** The browser's push subscription, as `PushSubscription.toJSON()` gives it. */
export interface SocialReminderSubscribeParams {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface SocialReminderUnsubscribeParams {
  endpoint: string;
}
