import { socialIdSchema } from "@/domains/admin/social/services/social_campaign_schemas";
import { socialPieceUpdateSchema } from "@/domains/admin/social/services/social_piece_schemas";
import {
  archiveSocialPiece,
  updateSocialPiece,
} from "@/domains/admin/social/services/social_piece_service";
import {
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import type {
  SocialPieceApiResponse,
  SocialPieceArchiveApiResponse,
} from "@/domains/admin/social/types/api_responses";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ pieceId: string }>;
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext,
): Promise<NextResponse<SocialPieceApiResponse>> {
  const { pieceId } = await params;
  return socialRoute(
    request,
    async () => {
      const id = socialIdSchema.safeParse(pieceId);
      const input = socialPieceUpdateSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!id.success || !input.success)
        throw new SocialRouteError("validation_error", 400);
      return { piece: await updateSocialPiece(id.data, input.data) };
    },
    { jsonBody: true },
  );
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext,
): Promise<NextResponse<SocialPieceArchiveApiResponse>> {
  const { pieceId } = await params;
  return socialRoute(request, async () => {
    const id = socialIdSchema.safeParse(pieceId);
    if (!id.success) throw new SocialRouteError("validation_error", 400);
    return { id: await archiveSocialPiece(id.data) };
  });
}
