BEGIN;

ALTER TABLE public."SocialPiece" ADD COLUMN "reminderSentAt" TIMESTAMP(3);

CREATE TABLE public."SocialPushSubscription" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "endpoint" TEXT NOT NULL,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSuccessAt" TIMESTAMP(3),
  CONSTRAINT "SocialPushSubscription_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SocialPushSubscription_endpoint_https" CHECK ("endpoint" LIKE 'https://%' AND char_length("endpoint") <= 2048)
);

CREATE UNIQUE INDEX "SocialPushSubscription_endpoint_key" ON public."SocialPushSubscription"("endpoint");
CREATE INDEX "SocialPushSubscription_userId_idx" ON public."SocialPushSubscription"("userId");
ALTER TABLE public."SocialPushSubscription" ADD CONSTRAINT "SocialPushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Private table: only the server-side database role reads it. Never exposed through Supabase APIs.
ALTER TABLE public."SocialPushSubscription" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."SocialPushSubscription" FROM PUBLIC, anon, authenticated;
COMMIT;
