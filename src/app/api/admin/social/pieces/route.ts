import { currentMonth } from "@/domains/admin/social/services/social_month";
import {
  socialPieceCreateSchema,
  socialPiecesListParamsSchema,
} from "@/domains/admin/social/services/social_piece_schemas";
import {
  createSocialPiece,
  listSocialPiecesForMonth,
} from "@/domains/admin/social/services/social_piece_service";
import {
  readQueryParams,
  socialRoute,
  SocialRouteError,
} from "@/domains/admin/social/services/social_route";
import { businessDate } from "@/domains/admin/social/services/social_week";
import type {
  SocialPieceApiResponse,
  SocialPiecesListApiResponse,
} from "@/domains/admin/social/types/api_responses";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET(
  request: NextRequest,
): Promise<NextResponse<SocialPiecesListApiResponse>> {
  return socialRoute(request, async () => {
    const params = socialPiecesListParamsSchema.safeParse(
      readQueryParams(request),
    );
    if (!params.success) throw new SocialRouteError("validation_error", 400);
    const now = new Date();
    const month = params.data.month ?? currentMonth(now);
    return {
      month,
      today: businessDate(now),
      pieces: await listSocialPiecesForMonth(month),
    };
  });
}

export function POST(
  request: NextRequest,
): Promise<NextResponse<SocialPieceApiResponse>> {
  return socialRoute(
    request,
    async () => {
      const input = socialPieceCreateSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!input.success) throw new SocialRouteError("validation_error", 400);
      return { piece: await createSocialPiece(input.data) };
    },
    { jsonBody: true, successStatus: 201 },
  );
}
