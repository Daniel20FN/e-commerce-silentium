"use client";

import { Box, Stack, Tab, Tabs } from "@mui/material";
import { useState } from "react";
import type { SocialCopy } from "../services/social_copy";
import { SocialCalendar } from "./social_calendar";
import { SocialCampaignsPage } from "./social_campaigns_page";

const SOCIAL_TAB = {
  calendar: "calendar",
  campaigns: "campaigns",
} as const;

type SocialTab = (typeof SOCIAL_TAB)[keyof typeof SOCIAL_TAB];

const SOCIAL_TAB_VALUES = Object.values(SOCIAL_TAB);

/**
 * Social media workspace: the calendar says what to publish each day, the
 * campaigns hold the photos and guidance those pieces are prepared from.
 */
export function SocialPage({ copy }: { copy: SocialCopy }) {
  const [tab, setTab] = useState<SocialTab>(SOCIAL_TAB.calendar);

  return (
    <Stack spacing={3} sx={{ maxWidth: 1100 }}>
      <Tabs
        value={tab}
        onChange={(_event, next: string) => {
          const match = SOCIAL_TAB_VALUES.find((value) => value === next);
          if (match) setTab(match);
        }}
        aria-label={copy.tabs.label}
        sx={{ borderBottom: 1, borderColor: "divider" }}
      >
        {SOCIAL_TAB_VALUES.map((value) => (
          <Tab
            key={value}
            value={value}
            label={copy.tabs[value]}
            id={`social-tab-${value}`}
            aria-controls={`social-panel-${value}`}
          />
        ))}
      </Tabs>
      <Box
        role="tabpanel"
        id={`social-panel-${tab}`}
        aria-labelledby={`social-tab-${tab}`}
      >
        {tab === SOCIAL_TAB.calendar ? (
          <SocialCalendar copy={copy} />
        ) : (
          <SocialCampaignsPage copy={copy} />
        )}
      </Box>
    </Stack>
  );
}
