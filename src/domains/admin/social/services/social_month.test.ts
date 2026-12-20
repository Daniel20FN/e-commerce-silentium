import {
  addMonths,
  currentMonth,
  isClockTime,
  isMonth,
  monthGridRange,
  monthGridWeeks,
} from "./social_month";

describe("social month", () => {
  it("accepts only real months and 24-hour times", () => {
    expect(isMonth("2026-12")).toBe(true);
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth("2026-1")).toBe(false);
    expect(isClockTime("00:00")).toBe(true);
    expect(isClockTime("23:59")).toBe(true);
    expect(isClockTime("24:00")).toBe(false);
    expect(isClockTime("9:30")).toBe(false);
  });

  it("moves across year boundaries", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
  });

  it("uses the Colombia calendar for the current month", () => {
    // 1 January 03:00 UTC is still 31 December in Colombia.
    expect(currentMonth(new Date("2027-01-01T03:00:00.000Z"))).toBe("2026-12");
  });

  it("shows whole weeks from Monday to Sunday", () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    expect(monthGridRange("2026-12")).toEqual({
      from: "2026-11-30",
      to: "2027-01-03",
    });
    const weeks = monthGridWeeks("2026-12");
    expect(weeks).toHaveLength(5);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0][0]).toBe("2026-11-30");
    expect(weeks[4][6]).toBe("2027-01-03");
  });

  it("does not add an empty week when the month ends on Sunday", () => {
    // February 2026 runs exactly from Sunday 1 to Saturday 28.
    expect(monthGridRange("2026-02")).toEqual({
      from: "2026-01-26",
      to: "2026-03-01",
    });
  });
});
