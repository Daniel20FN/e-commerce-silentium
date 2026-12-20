import { socialIdSchema } from "@/domains/admin/social/services/social_campaign_schemas";
import { removeSocialPieceImage } from "@/domains/admin/social/services/social_piece_service";
import {
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import type { SocialPieceApiResponse } from "@/domains/admin/social/types/api_responses";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ pieceId: string; imageId: string }> },
): Promise<NextResponse<SocialPieceApiResponse>> {
  const { pieceId, imageId } = await params;
  return socialRoute(request, async () => {
    const piece = socialIdSchema.safeParse(pieceId);
    const image = socialIdSchema.safeParse(imageId);
    if (!piece.success || !image.success)
      throw new SocialRouteError("validation_error", 400);
    const removed = await removeSocialPieceImage(piece.data, image.data);
    await createSupabaseAdminClient()
      .storage.from(removed.storage.bucket)
      .remove([removed.storage.path])
      .catch(() => undefined);
    return { piece: removed.piece };
  });
}
