import {
  socialReminderSubscribeSchema,
  socialReminderUnsubscribeSchema,
} from "./social_reminder_schemas";

const valid = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc",
  p256dh:
    "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
  auth: "tBHItJI5svbpez7KI4CCXg",
};

describe("social reminder schemas", () => {
  it("accepts a browser push subscription", () => {
    expect(socialReminderSubscribeSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    { ...valid, endpoint: "http://push.example/abc" },
    { ...valid, endpoint: "javascript:alert(1)" },
    { ...valid, p256dh: "not base64!" },
    { ...valid, auth: "" },
    { ...valid, userId: "someone-else" },
  ])("rejects %j", (input) => {
    expect(socialReminderSubscribeSchema.safeParse(input).success).toBe(false);
  });

  it("needs an https endpoint to unsubscribe", () => {
    expect(
      socialReminderUnsubscribeSchema.safeParse({ endpoint: valid.endpoint })
        .success,
    ).toBe(true);
    expect(
      socialReminderUnsubscribeSchema.safeParse({ endpoint: "nope" }).success,
    ).toBe(false);
  });
});
