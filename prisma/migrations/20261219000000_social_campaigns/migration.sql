BEGIN;
CREATE TYPE public."SocialCampaignImageSource" AS ENUM ('upload', 'catalog');

CREATE TABLE public."SocialCampaign" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "weekStart" DATE NOT NULL,
  "guidance" TEXT NOT NULL DEFAULT '',
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SocialCampaign_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "social_campaign_name_present" CHECK (length(btrim("name")) BETWEEN 1 AND 80),
  CONSTRAINT "social_campaign_guidance_length" CHECK (length("guidance") <= 1000),
  -- Weeks always start on Monday (ISO day 1), matching the Colombia calendar week.
  CONSTRAINT "social_campaign_week_starts_monday" CHECK (EXTRACT(ISODOW FROM "weekStart") = 1)
);

CREATE INDEX "SocialCampaign_deletedAt_weekStart_idx" ON public."SocialCampaign"("deletedAt", "weekStart");

CREATE TABLE public."SocialCampaignImage" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "source" public."SocialCampaignImageSource" NOT NULL,
  "catalogImageId" TEXT,
  "bucket" TEXT,
  "path" TEXT,
  "publicUrl" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SocialCampaignImage_pkey" PRIMARY KEY ("id"),
  -- Uploaded photos own a Storage object; catalog photos only point at one.
  CONSTRAINT "social_campaign_image_upload_location" CHECK (
    "source" <> 'upload' OR ("bucket" IS NOT NULL AND "path" IS NOT NULL AND "catalogImageId" IS NULL)
  ),
  CONSTRAINT "social_campaign_image_catalog_location" CHECK (
    "source" <> 'catalog' OR ("bucket" IS NULL AND "path" IS NULL)
  )
);

CREATE UNIQUE INDEX "SocialCampaignImage_campaignId_catalogImageId_key" ON public."SocialCampaignImage"("campaignId", "catalogImageId");
CREATE INDEX "SocialCampaignImage_campaignId_position_idx" ON public."SocialCampaignImage"("campaignId", "position");
ALTER TABLE public."SocialCampaignImage" ADD CONSTRAINT "SocialCampaignImage_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES public."SocialCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE public."SocialCampaignImage" ADD CONSTRAINT "SocialCampaignImage_catalogImageId_fkey" FOREIGN KEY ("catalogImageId") REFERENCES public."CatalogImage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Private planning tables: only the server-side database role reads them. Never exposed through Supabase APIs.
ALTER TABLE public."SocialCampaign" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."SocialCampaignImage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."SocialCampaign" FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public."SocialCampaignImage" FROM PUBLIC, anon, authenticated;
COMMIT;
