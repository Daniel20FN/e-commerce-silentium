"use client";

import {
  isPanelInstalled,
  showInstallPrompt,
  subscribeInstallPrompt,
} from "@/domains/admin/services/admin_install_prompt";
import { InstallMobileOutlined } from "@mui/icons-material";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import { useState, useSyncExternalStore } from "react";

export interface AdminInstallCopy {
  button: string;
  dialogTitle: string;
  dialogIntro: string;
  androidTitle: string;
  androidSteps: string;
  iphoneTitle: string;
  iphoneSteps: string;
  desktopTitle: string;
  desktopSteps: string;
  close: string;
}

// The server cannot know whether the app is installed; render nothing there
// and decide after hydration so the markup always matches.
const installedOnServer = (): boolean => true;

/**
 * Header action that installs the panel as an app. It opens the browser's own
 * install dialog when available and otherwise explains the manual steps. It
 * hides itself once the panel runs as an installed app.
 */
export function AdminInstallButton({ copy }: { copy: AdminInstallCopy }) {
  const installed = useSyncExternalStore(
    subscribeInstallPrompt,
    isPanelInstalled,
    installedOnServer,
  );
  const [helpOpen, setHelpOpen] = useState(false);

  if (installed) return null;

  const install = (): void => {
    showInstallPrompt().then(
      (shown) => {
        if (!shown) setHelpOpen(true);
      },
      () => setHelpOpen(true),
    );
  };

  const steps = [
    { title: copy.androidTitle, text: copy.androidSteps },
    { title: copy.iphoneTitle, text: copy.iphoneSteps },
    { title: copy.desktopTitle, text: copy.desktopSteps },
  ];

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        aria-label={copy.button}
        startIcon={<InstallMobileOutlined />}
        onClick={install}
        sx={{
          flexShrink: 0,
          // Phones keep only the icon so the page title still fits.
          minWidth: { xs: 40, md: 64 },
          px: { xs: 1, md: 1.5 },
          "& .MuiButton-startIcon": { mx: { xs: 0, md: undefined } },
        }}
      >
        <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>
          {copy.button}
        </Box>
      </Button>
      <Dialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="admin-install-title"
      >
        <DialogTitle id="admin-install-title">{copy.dialogTitle}</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography color="text.secondary">{copy.dialogIntro}</Typography>
            {steps.map((step) => (
              <Stack key={step.title} spacing={0.25}>
                <Typography variant="subtitle2">{step.title}</Typography>
                <Typography variant="body2">{step.text}</Typography>
              </Stack>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHelpOpen(false)}>{copy.close}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
