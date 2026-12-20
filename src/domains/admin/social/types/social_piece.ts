export const SOCIAL_PIECE_TYPE = {
  story: "story",
  post: "post",
} as const;

export type SocialPieceType =
  (typeof SOCIAL_PIECE_TYPE)[keyof typeof SOCIAL_PIECE_TYPE];

export const SOCIAL_PIECE_TYPE_VALUES = Object.values(SOCIAL_PIECE_TYPE);

export const SOCIAL_PIECE_STATUS = {
  draft: "draft",
  scheduled: "scheduled",
  published: "published",
} as const;

export type SocialPieceStatus =
  (typeof SOCIAL_PIECE_STATUS)[keyof typeof SOCIAL_PIECE_STATUS];

export const SOCIAL_PIECE_STATUS_VALUES = Object.values(SOCIAL_PIECE_STATUS);

export const SOCIAL_PIECE_TITLE_MAX_LENGTH = 80;
/** Instagram's own caption limit. */
export const SOCIAL_PIECE_CAPTION_MAX_LENGTH = 2200;
/** Instagram's limit for a carousel; story sets use the same ceiling. */
export const SOCIAL_PIECE_MAX_IMAGES = 10;
/**
 * Final images are stored untouched so they keep their quality. The request
 * body must stay under the hosting limit of 4.5 MB.
 */
export const SOCIAL_PIECE_MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export interface SocialPieceImageDto {
  id: string;
  publicUrl: string;
  fileName: string;
}

export interface SocialPieceDto {
  id: string;
  type: SocialPieceType;
  status: SocialPieceStatus;
  title: string;
  caption: string;
  /** Planned day, `YYYY-MM-DD` in the Colombia calendar. */
  scheduledDate: string;
  /** Planned Colombia time, `HH:MM` (24 hours). */
  scheduledTime: string;
  images: SocialPieceImageDto[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
