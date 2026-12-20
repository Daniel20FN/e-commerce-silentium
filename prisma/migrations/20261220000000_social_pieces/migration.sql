BEGIN;
CREATE TYPE public."SocialPieceType" AS ENUM ('story', 'post');
CREATE TYPE public."SocialPieceStatus" AS ENUM ('draft', 'scheduled', 'published');

CREATE TABLE public."SocialPiece" (
  "id" TEXT NOT NULL,
  "type" public."SocialPieceType" NOT NULL,
  "status" public."SocialPieceStatus" NOT NULL DEFAULT 'draft',
  "title" TEXT NOT NULL,
  "caption" TEXT NOT NULL DEFAULT '',
  "scheduledDate" DATE NOT NULL,
  "scheduledTime" TEXT NOT NULL,
  "publishedAt" TIMESTAMP(3),
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SocialPiece_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "social_piece_title_present" CHECK (length(btrim("title")) BETWEEN 1 AND 80),
  -- Instagram accepts captions of up to 2200 characters.
  CONSTRAINT "social_piece_caption_length" CHECK (length("caption") <= 2200),
  -- Colombia wall-clock time, 24 hours.
  CONSTRAINT "social_piece_time_format" CHECK ("scheduledTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CONSTRAINT "social_piece_published_at" CHECK (("status" = 'published') = ("publishedAt" IS NOT NULL))
);

CREATE INDEX "SocialPiece_deletedAt_scheduledDate_idx" ON public."SocialPiece"("deletedAt", "scheduledDate");

CREATE TABLE public."SocialPieceImage" (
  "id" TEXT NOT NULL,
  "pieceId" TEXT NOT NULL,
  "bucket" TEXT NOT NULL,
  "path" TEXT NOT NULL,
  "publicUrl" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SocialPieceImage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SocialPieceImage_pieceId_position_idx" ON public."SocialPieceImage"("pieceId", "position");
ALTER TABLE public."SocialPieceImage" ADD CONSTRAINT "SocialPieceImage_pieceId_fkey" FOREIGN KEY ("pieceId") REFERENCES public."SocialPiece"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Private planning tables: only the server-side database role reads them. Never exposed through Supabase APIs.
ALTER TABLE public."SocialPiece" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."SocialPieceImage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."SocialPiece" FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public."SocialPieceImage" FROM PUBLIC, anon, authenticated;
COMMIT;
