/** @jest-environment node */

import { isSocialPieceUploadPath } from "./social_piece_upload";

jest.mock("@/lib/prisma", () => ({ prisma: {} }));
jest.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: jest.fn(),
}));

describe("social piece upload paths", () => {
  const piece = "cmabc123";
  const own = `catalog/social/pieza-${piece}/2026-12-20/uuid-kids-1.png`;

  it("accepts only locations handed out for that piece", () => {
    expect(isSocialPieceUploadPath(piece, own)).toBe(true);
    expect(isSocialPieceUploadPath("other", own)).toBe(false);
    expect(
      isSocialPieceUploadPath(piece, "catalog/product/x/2026-12-20/a.png"),
    ).toBe(false);
  });

  it("rejects traversal, doubled slashes and odd characters", () => {
    const base = `catalog/social/pieza-${piece}/`;
    expect(isSocialPieceUploadPath(piece, `${base}../x.png`)).toBe(false);
    expect(isSocialPieceUploadPath(piece, `${base}/x.png`)).toBe(false);
    expect(isSocialPieceUploadPath(piece, `${base}a b.png`)).toBe(false);
    expect(isSocialPieceUploadPath(piece, `${base}A.png`)).toBe(false);
  });
});
