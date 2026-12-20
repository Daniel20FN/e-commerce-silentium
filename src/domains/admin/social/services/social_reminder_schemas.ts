import { z } from "zod";

const ENDPOINT_MAX_LENGTH = 2048;
const KEY_MAX_LENGTH = 256;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+={0,2}$/;

const keySchema = z
  .string()
  .min(1)
  .max(KEY_MAX_LENGTH)
  .regex(BASE64URL_PATTERN, { error: "validation_error" });

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const endpointSchema = z
  .string()
  .max(ENDPOINT_MAX_LENGTH)
  .refine(isHttpsUrl, { error: "validation_error" });

/** What `PushSubscription.toJSON()` yields in the browser, minus extras. */
export const socialReminderSubscribeSchema = z
  .object({
    endpoint: endpointSchema,
    p256dh: keySchema,
    auth: keySchema,
  })
  .strict();

export const socialReminderUnsubscribeSchema = z
  .object({ endpoint: endpointSchema })
  .strict();

export type SocialReminderSubscribeInput = z.output<
  typeof socialReminderSubscribeSchema
>;
