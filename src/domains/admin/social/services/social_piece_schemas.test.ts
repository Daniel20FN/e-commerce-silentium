import {
  socialPieceCreateSchema,
  socialPiecesListParamsSchema,
  socialPieceUpdateSchema,
} from "./social_piece_schemas";

const base = {
  type: "story",
  title: "Historias de Kids",
  scheduledDate: "2026-12-21",
  scheduledTime: "12:00",
};

describe("social piece schemas", () => {
  it("trims the title and defaults the caption", () => {
    expect(
      socialPieceCreateSchema.parse({ ...base, title: "  Kids " }),
    ).toEqual({ ...base, title: "Kids", caption: "" });
  });

  it("rejects bad dates, times, types and extra keys", () => {
    const rejects = (input: object): boolean =>
      !socialPieceCreateSchema.safeParse(input).success;
    expect(rejects({ ...base, scheduledDate: "2026-02-30" })).toBe(true);
    expect(rejects({ ...base, scheduledTime: "25:00" })).toBe(true);
    expect(rejects({ ...base, type: "reel" })).toBe(true);
    expect(rejects({ ...base, title: "   " })).toBe(true);
    expect(rejects({ ...base, status: "published" })).toBe(true);
    expect(rejects({ ...base, caption: "x".repeat(2201) })).toBe(true);
  });

  it("allows a status-only update but not an empty one", () => {
    expect(socialPieceUpdateSchema.parse({ status: "published" })).toEqual({
      status: "published",
    });
    expect(socialPieceUpdateSchema.safeParse({}).success).toBe(false);
    expect(socialPieceUpdateSchema.safeParse({ status: "sent" }).success).toBe(
      false,
    );
  });

  it("accepts an optional month", () => {
    expect(socialPiecesListParamsSchema.parse({})).toEqual({});
    expect(
      socialPiecesListParamsSchema.safeParse({ month: "2026-13" }).success,
    ).toBe(false);
  });
});
