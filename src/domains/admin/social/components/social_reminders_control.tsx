"use client";

import { useCancellableApiContext } from "@/context/use_cancellable_api_context";
import {
  NotificationsActive,
  NotificationsNone,
  NotificationsOff,
} from "@mui/icons-material";
import {
  Alert,
  Button,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
} from "@mui/material";
import { enqueueSnackbar } from "notistack";
import { useEffect, useState } from "react";
import { socialErrorMessage, type SocialCopy } from "../services/social_copy";
import {
  currentReminderSubscription,
  REMINDER_DEVICE_STATE,
  reminderDeviceState,
  subscribeToReminders,
  unsubscribeFromReminders,
  type ReminderDeviceState,
} from "../services/social_reminder_client";
import type {
  SocialReminderSubscribeParams,
  SocialReminderUnsubscribeParams,
} from "../types/api_params";
import type {
  SocialReminderConfigApiResponse,
  SocialReminderSubscriptionApiResponse,
  SocialReminderTestApiResponse,
} from "../types/api_responses";

const CONFIG_REQUEST_ID = "admin-social-reminders-config";
const SUBSCRIBE_REQUEST_ID = "admin-social-reminders-subscribe";
const TEST_REQUEST_ID = "admin-social-reminders-test";
const SUBSCRIPTION_PATH = "/admin/social/reminders/subscription";
const MENU_ID = "social-reminders-menu";

/**
 * Turns the "publish in 10 minutes" notifications on or off for this device.
 * The choice is per device: a phone and a computer are enabled separately.
 */
export function SocialRemindersControl({ copy }: { copy: SocialCopy }) {
  const text = copy.reminders;
  const { cancellableApi } = useCancellableApiContext();
  /** Null until the browser and the server have both been asked. */
  const [device, setDevice] = useState<ReminderDeviceState | null>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      reminderDeviceState(),
      cancellableApi.get<SocialReminderConfigApiResponse, undefined>(
        CONFIG_REQUEST_ID,
        SUBSCRIPTION_PATH,
      ),
      currentReminderSubscription(),
    ])
      .then(async ([state, config, subscription]) => {
        if (!active || !config) return;
        setPublicKey(config.publicKey);
        setDevice(state);
        // Keeps the server in step if this device was enabled by someone else.
        if (subscription && config.available)
          await cancellableApi.post<
            SocialReminderSubscriptionApiResponse,
            SocialReminderSubscribeParams
          >(SUBSCRIBE_REQUEST_ID, SUBSCRIPTION_PATH, subscription);
      })
      .catch(() => {
        // Reminders are optional: the calendar works without them.
      });
    return () => {
      active = false;
    };
  }, [cancellableApi]);

  async function enable(): Promise<void> {
    if (busy) return;
    setNotice(null);
    if (device === REMINDER_DEVICE_STATE.unsupported)
      return setNotice(text.unsupported);
    if (device === REMINDER_DEVICE_STATE.denied) return setNotice(text.denied);
    if (!publicKey) return setNotice(text.unavailable);
    setBusy(true);
    try {
      const subscription = await subscribeToReminders(publicKey);
      if (!subscription) {
        const state = await reminderDeviceState();
        setDevice(state);
        if (state === REMINDER_DEVICE_STATE.denied) setNotice(text.denied);
        return;
      }
      await cancellableApi.post<
        SocialReminderSubscriptionApiResponse,
        SocialReminderSubscribeParams
      >(
        SUBSCRIBE_REQUEST_ID,
        SUBSCRIPTION_PATH,
        subscription,
        text.feedback.enabled,
      );
      setDevice(REMINDER_DEVICE_STATE.on);
    } catch (error) {
      setNotice(
        error instanceof Error && error.message in copy.errors
          ? socialErrorMessage(copy, error)
          : text.feedback.failed,
      );
    } finally {
      setBusy(false);
    }
  }

  async function disable(): Promise<void> {
    setAnchor(null);
    if (busy) return;
    setBusy(true);
    try {
      const endpoint = await unsubscribeFromReminders();
      if (endpoint)
        await cancellableApi.delete<
          SocialReminderSubscriptionApiResponse,
          SocialReminderUnsubscribeParams
        >(SUBSCRIBE_REQUEST_ID, SUBSCRIPTION_PATH, { endpoint });
      setDevice(REMINDER_DEVICE_STATE.off);
      enqueueSnackbar(text.feedback.disabled, { variant: "info" });
    } catch (error) {
      setNotice(socialErrorMessage(copy, error));
    } finally {
      setBusy(false);
    }
  }

  async function sendTest(): Promise<void> {
    setAnchor(null);
    setNotice(null);
    try {
      await cancellableApi.post<SocialReminderTestApiResponse, undefined>(
        TEST_REQUEST_ID,
        "/admin/social/reminders/test",
        undefined,
        text.feedback.testSent,
      );
    } catch (error) {
      setNotice(socialErrorMessage(copy, error));
    }
  }

  if (device === null) return null;
  const on = device === REMINDER_DEVICE_STATE.on;
  const blocked =
    device === REMINDER_DEVICE_STATE.unsupported ||
    device === REMINDER_DEVICE_STATE.denied;

  return (
    <Stack spacing={1} alignItems={{ xs: "stretch", sm: "flex-end" }}>
      {on ? (
        <>
          <Button
            variant="outlined"
            color="success"
            startIcon={<NotificationsActive />}
            aria-haspopup="menu"
            aria-controls={anchor ? MENU_ID : undefined}
            aria-expanded={anchor ? "true" : undefined}
            aria-label={text.menuLabel}
            disabled={busy}
            onClick={(event) => setAnchor(event.currentTarget)}
          >
            {text.enabled}
          </Button>
          <Menu
            id={MENU_ID}
            anchorEl={anchor}
            open={anchor !== null}
            onClose={() => setAnchor(null)}
          >
            <MenuItem onClick={() => void sendTest()}>
              <ListItemText>{text.test}</ListItemText>
            </MenuItem>
            <MenuItem onClick={() => void disable()}>
              <ListItemText>{text.disable}</ListItemText>
            </MenuItem>
          </Menu>
        </>
      ) : (
        <Button
          variant="outlined"
          startIcon={blocked ? <NotificationsOff /> : <NotificationsNone />}
          title={text.helper}
          disabled={busy}
          onClick={() => void enable()}
        >
          {text.enable}
        </Button>
      )}
      {notice && (
        <Alert
          severity="warning"
          onClose={() => setNotice(null)}
          sx={{ maxWidth: 420 }}
        >
          {notice}
        </Alert>
      )}
    </Stack>
  );
}
