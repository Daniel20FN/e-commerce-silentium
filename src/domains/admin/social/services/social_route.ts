import { canAccessAdmin } from "@/domains/admin/services/admin_roles";
import { resolveCurrentUser } from "@/domains/auth/services/resolve_current_user";
import type { CurrentUserDto } from "@/domains/auth/types/current_user";
import {
  copySupabaseResponseCookies,
  createRouteHandlerSupabaseClient,
} from "@/lib/supabase/server";
import type {
  ApiResponse,
  ApiResponseType,
} from "@/types/api-service/api_response";
import { NextRequest, NextResponse } from "next/server";
import { SocialCampaignError } from "./social_campaign_service";

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
} as const;

function typeForStatus(status: number): ApiResponseType {
  switch (status) {
    case 400:
      return "validation_error";
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 422:
      return "invalid_state";
    default:
      return "service_unavailable";
  }
}

export class SocialRouteError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
  ) {
    super(code);
  }
}

interface SocialRouteOptions {
  /** Mutations that carry a JSON body also require a JSON content type. */
  jsonBody?: boolean;
  successStatus?: number;
}

/**
 * Session-cookie route for the admin social planner. Only an active admin or
 * superadmin may use it, and every mutation must come from the panel itself
 * (same origin).
 */
export async function socialRoute<T>(
  request: NextRequest,
  action: (user: CurrentUserDto) => Promise<T>,
  options: SocialRouteOptions = {},
): Promise<NextResponse<ApiResponse<T>>> {
  const cookies = NextResponse.json(null);
  let body: ApiResponse<T>;
  let status = options.successStatus ?? 200;
  try {
    if (
      request.method !== "GET" &&
      (request.headers.get("origin") !== request.nextUrl.origin ||
        (options.jsonBody &&
          !request.headers.get("content-type")?.startsWith("application/json")))
    )
      throw new SocialRouteError("forbidden", 403);
    const client = createRouteHandlerSupabaseClient(request, cookies);
    const user = await resolveCurrentUser(client);
    if (!user) throw new SocialRouteError("unauthorized", 401);
    if (!canAccessAdmin(user) || user.status !== "active")
      throw new SocialRouteError("forbidden", 403);
    body = { data: await action(user) };
  } catch (error) {
    if (
      error instanceof SocialRouteError ||
      error instanceof SocialCampaignError
    ) {
      status = error.status;
      body = { type: typeForStatus(status), message: error.code };
    } else {
      console.error("social_campaign_operation_failed", {
        method: request.method,
      });
      status = 503;
      body = { type: "service_unavailable", message: "social_unavailable" };
    }
  }
  return copySupabaseResponseCookies(
    cookies,
    NextResponse.json(body, { status, headers: PRIVATE_HEADERS }),
  );
}

/** Reads the `params` query value the shared API client sends on GET. */
export function readQueryParams(request: NextRequest): unknown {
  const raw = request.nextUrl.searchParams.get("params");
  if (!raw) return {};
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}
