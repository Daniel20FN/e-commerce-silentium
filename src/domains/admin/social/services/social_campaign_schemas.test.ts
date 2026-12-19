import {
  socialCampaignCatalogImagesSchema,
  socialCampaignCreateSchema,
  socialCampaignUpdateSchema,
} from "./social_campaign_schemas";

describe("social campaign schemas", () => {
  it("trims the name and defaults the guidance", () => {
    expect(
      socialCampaignCreateSchema.parse({
        name: "  Campaña de Navidad ",
        weekStart: "2026-12-21",
      }),
    ).toEqual({
      name: "Campaña de Navidad",
      weekStart: "2026-12-21",
      guidance: "",
    });
  });

  it("rejects weeks that do not start on Monday, empty names and extra keys", () => {
    const base = { name: "Navidad", weekStart: "2026-12-21", guidance: "" };
    expect(
      socialCampaignCreateSchema.safeParse({ ...base, weekStart: "2026-12-22" })
        .success,
    ).toBe(false);
    expect(
      socialCampaignCreateSchema.safeParse({ ...base, name: "   " }).success,
    ).toBe(false);
    expect(
      socialCampaignCreateSchema.safeParse({ ...base, deletedAt: null })
        .success,
    ).toBe(false);
  });

  it("requires at least one field on update", () => {
    expect(socialCampaignUpdateSchema.safeParse({}).success).toBe(false);
    expect(socialCampaignUpdateSchema.safeParse({ guidance: "" }).success).toBe(
      true,
    );
  });

  it("deduplicates the chosen product photos", () => {
    expect(
      socialCampaignCatalogImagesSchema.parse({
        catalogImageIds: ["a", "b", "a"],
      }).catalogImageIds,
    ).toEqual(["a", "b"]);
  });
});
