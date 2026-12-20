import {
  isReminderDue,
  pieceInstant,
  reminderDateWindow,
} from "./social_reminder_time";

describe("social reminder timing", () => {
  it("reads planned times as Colombia time (UTC-5)", () => {
    expect(pieceInstant("2026-12-21", "12:00").toISOString()).toBe(
      "2026-12-21T17:00:00.000Z",
    );
    expect(pieceInstant("2026-12-31", "22:30").toISOString()).toBe(
      "2027-01-01T03:30:00.000Z",
    );
  });

  it("is due from ten minutes before until twenty minutes after", () => {
    const due = (iso: string): boolean =>
      isReminderDue("2026-12-21", "12:00", new Date(iso));
    expect(due("2026-12-21T16:49:59.000Z")).toBe(false);
    expect(due("2026-12-21T16:50:00.000Z")).toBe(true);
    expect(due("2026-12-21T17:00:00.000Z")).toBe(true);
    expect(due("2026-12-21T17:19:59.000Z")).toBe(true);
    expect(due("2026-12-21T17:20:00.000Z")).toBe(false);
  });

  it("looks at the Colombia days around now", () => {
    // 03:00 UTC is still the previous evening in Colombia.
    expect(reminderDateWindow(new Date("2027-01-01T03:00:00.000Z"))).toEqual({
      from: "2026-12-30",
      to: "2027-01-01",
    });
  });
});
