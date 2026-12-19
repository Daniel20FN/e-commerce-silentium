"use client";

import { useCancellableApiContext } from "@/context/use_cancellable_api_context";
import {
  AddPhotoAlternateOutlined,
  ArchiveOutlined,
  CampaignOutlined,
  Close,
  CollectionsOutlined,
  EditOutlined,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { enqueueSnackbar } from "notistack";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { prepareSocialPhoto } from "../services/prepare_social_photo";
import {
  socialErrorMessage,
  weekTitle,
  type SocialCopy,
} from "../services/social_copy";
import type { SocialCampaignsListParams } from "../types/api_params";
import type {
  SocialCampaignApiResponse,
  SocialCampaignsListApiResponse,
} from "../types/api_responses";
import {
  SOCIAL_CAMPAIGN_MAX_IMAGES,
  SOCIAL_CAMPAIGN_SCOPE,
  SOCIAL_IMAGE_SOURCE,
  type SocialCampaignDto,
  type SocialCampaignImageDto,
  type SocialCampaignScope,
} from "../types/social_campaign";
import {
  ArchiveCampaignDialog,
  CampaignFormDialog,
  CatalogPickerDialog,
} from "./social_campaign_dialogs";

const LIST_REQUEST_ID = "admin-social-campaigns-list";
const ACCEPTED_PHOTO_TYPES = "image/jpeg,image/png,image/webp,image/avif";

function campaignPath(campaignId: string): string {
  return `/admin/social/campaigns/${encodeURIComponent(campaignId)}`;
}

type CampaignDialog =
  | { kind: "create" }
  | { kind: "edit"; campaign: SocialCampaignDto }
  | { kind: "archive"; campaign: SocialCampaignDto }
  | { kind: "catalog"; campaign: SocialCampaignDto };

interface UploadProgress {
  campaignId: string;
  current: number;
  total: number;
}

interface CampaignCardProps {
  copy: SocialCopy;
  campaign: SocialCampaignDto;
  upload: UploadProgress | null;
  /** True while any campaign is uploading: uploads run one at a time. */
  uploadsBlocked: boolean;
  onUpload: (campaign: SocialCampaignDto, files: File[]) => void;
  onRemovePhoto: (
    campaign: SocialCampaignDto,
    image: SocialCampaignImageDto,
  ) => void;
  onOpen: (dialog: CampaignDialog) => void;
}

function CampaignCard({
  copy,
  campaign,
  upload,
  uploadsBlocked,
  onUpload,
  onRemovePhoto,
  onOpen,
}: CampaignCardProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const full = campaign.images.length >= SOCIAL_CAMPAIGN_MAX_IMAGES;

  function filesChosen(event: ChangeEvent<HTMLInputElement>): void {
    const files = Array.from(event.target.files ?? []);
    // Reset so choosing the same photo again still triggers a change.
    event.target.value = "";
    if (files.length > 0) onUpload(campaign, files);
  }

  return (
    <Paper component="li" variant="outlined" sx={{ p: 2, listStyle: "none" }}>
      <Stack spacing={1.5}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="h6"
              component="h3"
              sx={{ overflowWrap: "anywhere" }}
            >
              {campaign.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {copy.photosCount
                .replace("{count}", String(campaign.images.length))
                .replace("{max}", String(SOCIAL_CAMPAIGN_MAX_IMAGES))}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            <Button
              size="small"
              startIcon={<EditOutlined />}
              onClick={() => onOpen({ kind: "edit", campaign })}
            >
              {copy.actions.edit}
            </Button>
            <Button
              size="small"
              color="error"
              startIcon={<ArchiveOutlined />}
              onClick={() => onOpen({ kind: "archive", campaign })}
            >
              {copy.actions.archive}
            </Button>
          </Stack>
        </Stack>

        <Typography
          color={campaign.guidance ? "text.primary" : "text.secondary"}
          sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
        >
          {campaign.guidance || copy.noGuidance}
        </Typography>

        {campaign.images.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {copy.noPhotos}
          </Typography>
        ) : (
          <Box
            component="ul"
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(3, 1fr)",
                sm: "repeat(5, 1fr)",
                md: "repeat(8, 1fr)",
              },
              gap: 1,
              p: 0,
              m: 0,
              listStyle: "none",
            }}
          >
            {campaign.images.map((image) => (
              <Box
                component="li"
                key={image.id}
                sx={{
                  position: "relative",
                  aspectRatio: "1 / 1",
                  borderRadius: 1,
                  overflow: "hidden",
                  bgcolor: "action.hover",
                }}
              >
                <Box
                  component="img"
                  src={image.publicUrl}
                  alt={image.fileName}
                  title={
                    image.source === SOCIAL_IMAGE_SOURCE.catalog
                      ? copy.sourceCatalog
                      : undefined
                  }
                  loading="lazy"
                  sx={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
                <IconButton
                  size="small"
                  aria-label={copy.actions.removePhoto.replace(
                    "{name}",
                    image.fileName,
                  )}
                  onClick={() => onRemovePhoto(campaign, image)}
                  sx={{
                    position: "absolute",
                    top: 2,
                    right: 2,
                    bgcolor: "background.paper",
                    "&:hover": { bgcolor: "background.paper" },
                  }}
                >
                  <Close fontSize="small" />
                </IconButton>
              </Box>
            ))}
          </Box>
        )}

        {upload && (
          <Stack direction="row" spacing={1} alignItems="center" role="status">
            <CircularProgress size={18} />
            <Typography variant="body2">
              {copy.uploading
                .replace("{current}", String(upload.current))
                .replace("{total}", String(upload.total))}
            </Typography>
          </Stack>
        )}

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button
            variant="contained"
            startIcon={<AddPhotoAlternateOutlined />}
            disabled={full || uploadsBlocked}
            onClick={() => fileInput.current?.click()}
          >
            {copy.actions.upload}
          </Button>
          <Button
            startIcon={<CollectionsOutlined />}
            disabled={full || uploadsBlocked}
            onClick={() => onOpen({ kind: "catalog", campaign })}
          >
            {copy.actions.pickCatalog}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPTED_PHOTO_TYPES}
            multiple
            hidden
            onChange={filesChosen}
          />
        </Stack>
      </Stack>
    </Paper>
  );
}

/**
 * Weekly campaign planner for social media: each campaign belongs to one
 * week and carries the photos and the guidance used to prepare that week's
 * posts and stories.
 */
export function SocialCampaignsPage({ copy }: { copy: SocialCopy }) {
  const { cancellableApi } = useCancellableApiContext();
  const [scope, setScope] = useState<SocialCampaignScope>(
    SOCIAL_CAMPAIGN_SCOPE.current,
  );
  const [campaigns, setCampaigns] = useState<SocialCampaignDto[] | null>(null);
  const [weekOptions, setWeekOptions] = useState<string[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [dialog, setDialog] = useState<CampaignDialog | null>(null);
  const [upload, setUpload] = useState<UploadProgress | null>(null);

  useEffect(() => {
    let active = true;
    cancellableApi
      .get<SocialCampaignsListApiResponse, SocialCampaignsListParams>(
        LIST_REQUEST_ID,
        "/admin/social/campaigns",
        { scope },
      )
      .then((result) => {
        if (!active || !result) return;
        setCampaigns(result.campaigns);
        setWeekOptions(result.weekOptions);
        setLoadFailed(false);
      })
      .catch((error: unknown) => {
        if (!active || (error instanceof Error && error.name === "AbortError"))
          return;
        setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [cancellableApi, scope, reloadCount]);

  function changeScope(next: SocialCampaignScope | null): void {
    if (!next || next === scope) return;
    setCampaigns(null);
    setLoadFailed(false);
    setScope(next);
  }

  function replaceCampaign(updated: SocialCampaignDto): void {
    setCampaigns(
      (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)) ??
        null,
    );
  }

  /** A saved campaign may have moved to another week or be brand new. */
  function campaignSaved(): void {
    setDialog(null);
    setReloadCount((count) => count + 1);
  }

  async function uploadPhotos(
    campaign: SocialCampaignDto,
    files: File[],
  ): Promise<void> {
    if (upload) return;
    const room = SOCIAL_CAMPAIGN_MAX_IMAGES - campaign.images.length;
    const queue = files.slice(0, room);
    let done = 0;
    let failure: string | null =
      queue.length < files.length ? copy.errors.social_image_limit : null;
    for (const [index, file] of queue.entries()) {
      setUpload({
        campaignId: campaign.id,
        current: index + 1,
        total: queue.length,
      });
      try {
        const form = new FormData();
        form.set("file", await prepareSocialPhoto(file));
        const result = await cancellableApi.post<
          SocialCampaignApiResponse,
          FormData
        >(
          `admin-social-upload-${campaign.id}-${index}`,
          `${campaignPath(campaign.id)}/images`,
          form,
        );
        if (!result) break;
        replaceCampaign(result.campaign);
        done += 1;
      } catch (error) {
        failure = socialErrorMessage(copy, error);
        break;
      }
    }
    setUpload(null);
    if (failure) {
      enqueueSnackbar(
        copy.uploadPartial
          .replace("{done}", String(done))
          .replace("{total}", String(files.length))
          .replace("{error}", failure),
        { variant: done > 0 ? "warning" : "error", preventDuplicate: true },
      );
    } else if (done > 0) {
      enqueueSnackbar(copy.uploadDone, {
        variant: "success",
        preventDuplicate: true,
        autoHideDuration: 1500,
      });
    }
  }

  async function removePhoto(
    campaign: SocialCampaignDto,
    image: SocialCampaignImageDto,
  ): Promise<void> {
    try {
      const result = await cancellableApi.delete<
        SocialCampaignApiResponse,
        undefined
      >(
        `admin-social-remove-${image.id}`,
        `${campaignPath(campaign.id)}/images/${encodeURIComponent(image.id)}`,
        undefined,
        copy.photoRemoved,
      );
      if (result) replaceCampaign(result.campaign);
    } catch (error) {
      enqueueSnackbar(socialErrorMessage(copy, error), {
        variant: "error",
        preventDuplicate: true,
      });
    }
  }

  const past = scope === SOCIAL_CAMPAIGN_SCOPE.past;
  const weeks = [...new Set(campaigns?.map((item) => item.weekStart) ?? [])];

  return (
    <Stack spacing={3} sx={{ maxWidth: 1100 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "flex-start" }}
      >
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{ maxWidth: 720 }}
        >
          {copy.intro}
        </Typography>
        <Button
          variant="contained"
          startIcon={<CampaignOutlined />}
          disabled={weekOptions.length === 0}
          onClick={() => setDialog({ kind: "create" })}
          sx={{ flexShrink: 0 }}
        >
          {copy.createButton}
        </Button>
      </Stack>

      <ToggleButtonGroup
        exclusive
        size="small"
        value={scope}
        onChange={(_event, next: SocialCampaignScope | null) =>
          changeScope(next)
        }
        aria-label={copy.scopeLabel}
      >
        <ToggleButton value={SOCIAL_CAMPAIGN_SCOPE.current}>
          {copy.scopeCurrent}
        </ToggleButton>
        <ToggleButton value={SOCIAL_CAMPAIGN_SCOPE.past}>
          {copy.scopePast}
        </ToggleButton>
      </ToggleButtonGroup>

      {campaigns === null && !loadFailed && (
        <Stack direction="row" spacing={1} alignItems="center" role="status">
          <CircularProgress size={20} />
          <Typography>{copy.loading}</Typography>
        </Stack>
      )}

      {loadFailed && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => setReloadCount((count) => count + 1)}
            >
              {copy.retry}
            </Button>
          }
        >
          {copy.errorTitle}
        </Alert>
      )}

      {campaigns !== null && campaigns.length === 0 && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Typography variant="h6" component="h2">
            {past ? copy.emptyPastTitle : copy.emptyCurrentTitle}
          </Typography>
          <Typography color="text.secondary">
            {past ? copy.emptyPastDescription : copy.emptyCurrentDescription}
          </Typography>
        </Paper>
      )}

      {weeks.map((week) => {
        const title = weekTitle(copy, week, weekOptions[0]);
        return (
          <Stack key={week} component="section" spacing={1.5}>
            <Typography variant="subtitle1" component="h2" fontWeight={600}>
              {title}
            </Typography>
            <Stack
              component="ul"
              spacing={1.5}
              sx={{ p: 0, m: 0 }}
              aria-label={copy.listLabel.replace("{week}", title)}
            >
              {campaigns
                ?.filter((item) => item.weekStart === week)
                .map((item) => (
                  <CampaignCard
                    key={item.id}
                    copy={copy}
                    campaign={item}
                    upload={upload?.campaignId === item.id ? upload : null}
                    uploadsBlocked={upload !== null}
                    onUpload={(target, files) =>
                      void uploadPhotos(target, files)
                    }
                    onRemovePhoto={(target, image) =>
                      void removePhoto(target, image)
                    }
                    onOpen={setDialog}
                  />
                ))}
            </Stack>
          </Stack>
        );
      })}

      {(dialog?.kind === "create" || dialog?.kind === "edit") && (
        <CampaignFormDialog
          copy={copy}
          campaign={dialog.kind === "edit" ? dialog.campaign : null}
          weekOptions={weekOptions}
          onClose={() => setDialog(null)}
          onSaved={campaignSaved}
        />
      )}
      {dialog?.kind === "archive" && (
        <ArchiveCampaignDialog
          copy={copy}
          campaign={dialog.campaign}
          onClose={() => setDialog(null)}
          onArchived={(id) => {
            setDialog(null);
            setCampaigns(
              (current) => current?.filter((item) => item.id !== id) ?? null,
            );
          }}
        />
      )}
      {dialog?.kind === "catalog" && (
        <CatalogPickerDialog
          copy={copy}
          campaign={dialog.campaign}
          onClose={() => setDialog(null)}
          onAdded={(updated) => {
            setDialog(null);
            replaceCampaign(updated);
          }}
        />
      )}
    </Stack>
  );
}
