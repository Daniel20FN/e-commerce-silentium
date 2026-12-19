import {
  addDays,
  businessDate,
  currentWeekStart,
  isIsoDate,
  isWeekStart,
  upcomingWeekStarts,
  weekEndOf,
  weekStartOf,
} from "./social_week";

describe("social campaign weeks", () => {
  it("resolves the Monday of any day, including Sunday", () => {
    expect(weekStartOf("2026-12-21")).toBe("2026-12-21");
    expect(weekStartOf("2026-12-24")).toBe("2026-12-21");
    expect(weekStartOf("2026-12-27")).toBe("2026-12-21");
    expect(weekStartOf("2026-12-28")).toBe("2026-12-28");
    expect(weekEndOf("2026-12-21")).toBe("2026-12-27");
  });

  it("crosses month and year boundaries", () => {
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });

  it("uses the Colombia calendar day, not UTC", () => {
    // Monday 03:00 UTC is still Sunday 22:00 in Bogotá.
    const lateSunday = new Date("2026-12-21T03:00:00.000Z");
    expect(businessDate(lateSunday)).toBe("2026-12-20");
    expect(currentWeekStart(lateSunday)).toBe("2026-12-14");
    expect(currentWeekStart(new Date("2026-12-21T05:00:00.000Z"))).toBe(
      "2026-12-21",
    );
  });

  it("offers consecutive Mondays starting with the current week", () => {
    expect(upcomingWeekStarts(new Date("2026-12-23T15:00:00.000Z"), 3)).toEqual(
      ["2026-12-21", "2026-12-28", "2027-01-04"],
    );
  });

  it("accepts only real dates and only Mondays as week starts", () => {
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("21/12/2026")).toBe(false);
    expect(isWeekStart("2026-12-21")).toBe(true);
    expect(isWeekStart("2026-12-22")).toBe(false);
  });
});
