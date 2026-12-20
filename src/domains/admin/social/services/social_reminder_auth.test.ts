import { isReminderRunAuthorized } from "./social_reminder_auth";

const SECRET = "s".repeat(40);

describe("reminder run authorization", () => {
  it("accepts only the exact bearer secret", () => {
    expect(isReminderRunAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(isReminderRunAuthorized(`Bearer ${SECRET}x`, SECRET)).toBe(false);
    expect(isReminderRunAuthorized(SECRET, SECRET)).toBe(false);
    expect(isReminderRunAuthorized(null, SECRET)).toBe(false);
  });

  it("lets nobody in without a strong configured secret", () => {
    expect(isReminderRunAuthorized("Bearer ", "")).toBe(false);
    expect(isReminderRunAuthorized("Bearer undefined", undefined)).toBe(false);
    expect(isReminderRunAuthorized("Bearer short", "short")).toBe(false);
  });
});
