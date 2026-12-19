"use client";

import { useCancellableApiContext } from "@/context/use_cancellable_api_context";
import { CheckCircle } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState, type FormEvent } from "react";
import {
  socialErrorMessage,
  weekTitle,
  type SocialCopy,
} from "../services/social_copy";
import type {
  SocialCampaignCatalogImagesParams,
  SocialCampaignCreateParams,
  SocialCampaignUpdateParams,
  SocialCatalogImagesListParams,
} from "../types/api_params";
import type {
  SocialCampaignApiResponse,
  SocialCampaignArchiveApiResponse,
  SocialCatalogImagesApiResponse,
} from "../types/api_responses";
import {
  SOCIAL_CAMPAIGN_GUIDANCE_MAX_LENGTH,
  SOCIAL_CAMPAIGN_MAX_IMAGES,
  SOCIAL_CAMPAIGN_NAME_MAX_LENGTH,
  type SocialCampaignDto,
  type SocialCatalogImageDto,
} from "../types/social_campaign";

const SAVE_REQUEST_ID = "admin-social-campaign-save";
const ARCHIVE_REQUEST_ID = "admin-social-campaign-archive";
const CATALOG_LIST_REQUEST_ID = "admin-social-catalog-list";
const CATALOG_ADD_REQUEST_ID = "admin-social-catalog-add";
const SEARCH_DEBOUNCE_MS = 300;

function campaignPath(campaignId: string): string {
  return `/admin/social/campaigns/${encodeURIComponent(campaignId)}`;
}

interface CampaignFormDialogProps {
  copy: SocialCopy;
  /** Campaign being edited; null creates a new one. */
  campaign: SocialCampaignDto | null;
  weekOptions: string[];
  onClose: () => void;
  onSaved: (campaign: SocialCampaignDto) => void;
}

/** Mounted only while open, so its fields always start from the campaign. */
export function CampaignFormDialog({
  copy,
  campaign,
  weekOptions,
  onClose,
  onSaved,
}: CampaignFormDialogProps) {
  const { cancellableApi, isPending } = useCancellableApiContext();
  const [name, setName] = useState(campaign?.name ?? "");
  const [weekStart, setWeekStart] = useState(
    campaign?.weekStart ?? weekOptions[0] ?? "",
  );
  const [guidance, setGuidance] = useState(campaign?.guidance ?? "");
  const [feedback, setFeedback] = useState<string | null>(null);
  const busy = isPending(SAVE_REQUEST_ID);
  // A campaign from a past week keeps its own week as a valid choice.
  const weeks =
    campaign && !weekOptions.includes(campaign.weekStart)
      ? [campaign.weekStart, ...weekOptions]
      : weekOptions;

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setFeedback(null);
    const input: SocialCampaignCreateParams = { name, weekStart, guidance };
    try {
      const result = campaign
        ? await cancellableApi.patch<
            SocialCampaignApiResponse,
            SocialCampaignUpdateParams
          >(SAVE_REQUEST_ID, campaignPath(campaign.id), input, copy.form.saved)
        : await cancellableApi.post<
            SocialCampaignApiResponse,
            SocialCampaignCreateParams
          >(
            SAVE_REQUEST_ID,
            "/admin/social/campaigns",
            input,
            copy.form.created,
          );
      if (!result) return;
      onSaved(result.campaign);
    } catch (error) {
      setFeedback(socialErrorMessage(copy, error));
    }
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      fullWidth
      maxWidth="sm"
      aria-labelledby="social-campaign-form-title"
    >
      <Box component="form" onSubmit={(event) => void submit(event)}>
        <DialogTitle id="social-campaign-form-title">
          {campaign ? copy.form.editTitle : copy.form.createTitle}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {feedback && <Alert severity="error">{feedback}</Alert>}
            <TextField
              label={copy.form.name}
              placeholder={copy.form.namePlaceholder}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              autoFocus
              fullWidth
              slotProps={{
                htmlInput: { maxLength: SOCIAL_CAMPAIGN_NAME_MAX_LENGTH },
              }}
            />
            <TextField
              select
              label={copy.form.week}
              helperText={copy.form.weekHelper}
              value={weekStart}
              onChange={(event) => setWeekStart(event.target.value)}
              required
              fullWidth
            >
              {weeks.map((week) => (
                <MenuItem key={week} value={week}>
                  {weekTitle(copy, week, weekOptions[0])}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label={copy.form.guidance}
              helperText={copy.form.guidanceHelper}
              value={guidance}
              onChange={(event) => setGuidance(event.target.value)}
              multiline
              minRows={3}
              fullWidth
              slotProps={{
                htmlInput: { maxLength: SOCIAL_CAMPAIGN_GUIDANCE_MAX_LENGTH },
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button disabled={busy} onClick={onClose}>
            {copy.form.cancel}
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={busy || !name.trim() || !weekStart}
          >
            {campaign ? copy.form.save : copy.form.create}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

interface ArchiveCampaignDialogProps {
  copy: SocialCopy;
  campaign: SocialCampaignDto;
  onClose: () => void;
  onArchived: (campaignId: string) => void;
}

export function ArchiveCampaignDialog({
  copy,
  campaign,
  onClose,
  onArchived,
}: ArchiveCampaignDialogProps) {
  const { cancellableApi, isPending } = useCancellableApiContext();
  const [feedback, setFeedback] = useState<string | null>(null);
  const busy = isPending(ARCHIVE_REQUEST_ID);

  async function confirm(): Promise<void> {
    if (busy) return;
    setFeedback(null);
    try {
      const result = await cancellableApi.delete<
        SocialCampaignArchiveApiResponse,
        undefined
      >(
        ARCHIVE_REQUEST_ID,
        campaignPath(campaign.id),
        undefined,
        copy.archive.success,
      );
      if (!result) return;
      onArchived(result.id);
    } catch (error) {
      setFeedback(socialErrorMessage(copy, error));
    }
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      fullWidth
      maxWidth="xs"
      aria-labelledby="social-campaign-archive-title"
    >
      <DialogTitle id="social-campaign-archive-title">
        {copy.archive.title}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {feedback && <Alert severity="error">{feedback}</Alert>}
          <Typography>
            {copy.archive.body.replace("{name}", campaign.name)}
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <Button disabled={busy} onClick={onClose}>
          {copy.archive.cancel}
        </Button>
        <Button
          color="error"
          variant="contained"
          disabled={busy}
          onClick={() => void confirm()}
        >
          {copy.archive.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface CatalogPickerDialogProps {
  copy: SocialCopy;
  campaign: SocialCampaignDto;
  onClose: () => void;
  onAdded: (campaign: SocialCampaignDto) => void;
}

/** Lets the person pick photos that already belong to products. */
export function CatalogPickerDialog({
  copy,
  campaign,
  onClose,
  onAdded,
}: CatalogPickerDialogProps) {
  const { cancellableApi, isPending } = useCancellableApiContext();
  const [search, setSearch] = useState("");
  const [images, setImages] = useState<SocialCatalogImageDto[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const busy = isPending(CATALOG_ADD_REQUEST_ID);
  const alreadyAdded = new Set(
    campaign.images.map((image) => image.catalogImageId),
  );
  const room = SOCIAL_CAMPAIGN_MAX_IMAGES - campaign.images.length;

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      const term = search.trim();
      cancellableApi
        .get<SocialCatalogImagesApiResponse, SocialCatalogImagesListParams>(
          CATALOG_LIST_REQUEST_ID,
          "/admin/social/catalog-images",
          term ? { search: term } : undefined,
        )
        .then((result) => {
          if (!active || !result) return;
          setImages(result.images);
          setLoadFailed(false);
        })
        .catch((error: unknown) => {
          if (
            !active ||
            (error instanceof Error && error.name === "AbortError")
          )
            return;
          setLoadFailed(true);
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cancellableApi, search]);

  function toggle(imageId: string): void {
    setSelected((current) =>
      current.includes(imageId)
        ? current.filter((id) => id !== imageId)
        : current.length < room
          ? [...current, imageId]
          : current,
    );
  }

  async function confirm(): Promise<void> {
    if (busy || selected.length === 0) return;
    setFeedback(null);
    try {
      const result = await cancellableApi.post<
        SocialCampaignApiResponse,
        SocialCampaignCatalogImagesParams
      >(
        CATALOG_ADD_REQUEST_ID,
        `${campaignPath(campaign.id)}/catalog-images`,
        { catalogImageIds: selected },
        copy.catalog.added,
      );
      if (!result) return;
      onAdded(result.campaign);
    } catch (error) {
      setFeedback(socialErrorMessage(copy, error));
    }
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      fullWidth
      maxWidth="md"
      aria-labelledby="social-catalog-picker-title"
    >
      <DialogTitle id="social-catalog-picker-title">
        {copy.catalog.title}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {feedback && <Alert severity="error">{feedback}</Alert>}
          <TextField
            type="search"
            label={copy.catalog.search}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            fullWidth
          />
          {loadFailed && <Alert severity="error">{copy.catalog.error}</Alert>}
          {images === null && !loadFailed && (
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              role="status"
            >
              <CircularProgress size={20} />
              <Typography>{copy.catalog.loading}</Typography>
            </Stack>
          )}
          {images !== null && images.length === 0 && (
            <Typography color="text.secondary">
              {search.trim() ? copy.catalog.empty : copy.catalog.emptyAll}
            </Typography>
          )}
          {images !== null && images.length > 0 && (
            <Box
              component="ul"
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "repeat(3, 1fr)",
                  sm: "repeat(4, 1fr)",
                  md: "repeat(6, 1fr)",
                },
                gap: 1,
                p: 0,
                m: 0,
                listStyle: "none",
              }}
            >
              {images.map((image) => {
                const added = alreadyAdded.has(image.id);
                const isSelected = selected.includes(image.id);
                return (
                  <Box component="li" key={image.id}>
                    <ButtonBase
                      onClick={() => toggle(image.id)}
                      disabled={added || busy}
                      aria-pressed={isSelected}
                      aria-label={
                        added
                          ? `${image.productName}. ${copy.catalog.alreadyAdded}`
                          : copy.catalog.selectPhoto.replace(
                              "{name}",
                              image.productName,
                            )
                      }
                      sx={{
                        position: "relative",
                        display: "block",
                        width: "100%",
                        aspectRatio: "1 / 1",
                        borderRadius: 1,
                        overflow: "hidden",
                        outline: (theme) =>
                          isSelected
                            ? `3px solid ${theme.palette.primary.main}`
                            : "none",
                        opacity: added ? 0.4 : 1,
                      }}
                    >
                      <Box
                        component="img"
                        src={image.publicUrl}
                        alt=""
                        loading="lazy"
                        sx={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                      {isSelected && (
                        <CheckCircle
                          color="primary"
                          sx={{
                            position: "absolute",
                            top: 4,
                            right: 4,
                            bgcolor: "background.paper",
                            borderRadius: "50%",
                          }}
                        />
                      )}
                    </ButtonBase>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      noWrap
                      sx={{ display: "block" }}
                    >
                      {image.productName}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <Button disabled={busy} onClick={onClose}>
          {copy.catalog.cancel}
        </Button>
        <Button
          variant="contained"
          disabled={busy || selected.length === 0}
          onClick={() => void confirm()}
        >
          {selected.length > 1
            ? copy.catalog.confirmCount.replace(
                "{count}",
                String(selected.length),
              )
            : copy.catalog.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
