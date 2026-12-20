"use client";

import { useCancellableApiContext } from "@/context/use_cancellable_api_context";
import {
  AddPhotoAlternateOutlined,
  Close,
  ContentCopyOutlined,
  DeleteOutline,
  EditOutlined,
  SaveAltOutlined,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { enqueueSnackbar } from "notistack";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  fetchSocialImageFiles,
  SAVE_IMAGES_RESULT,
  saveSocialImageFiles,
} from "../services/save_social_images";
import {
  clockLabel,
  longDayLabel,
  socialErrorMessage,
  type SocialCopy,
} from "../services/social_copy";
import type {
  SocialPieceCreateParams,
  SocialPieceUpdateParams,
} from "../types/api_params";
import type {
  SocialPieceApiResponse,
  SocialPieceArchiveApiResponse,
} from "../types/api_responses";
import {
  SOCIAL_PIECE_CAPTION_MAX_LENGTH,
  SOCIAL_PIECE_MAX_IMAGE_BYTES,
  SOCIAL_PIECE_MAX_IMAGES,
  SOCIAL_PIECE_STATUS,
  SOCIAL_PIECE_STATUS_VALUES,
  SOCIAL_PIECE_TITLE_MAX_LENGTH,
  SOCIAL_PIECE_TYPE,
  SOCIAL_PIECE_TYPE_VALUES,
  type SocialPieceDto,
  type SocialPieceImageDto,
  type SocialPieceStatus,
  type SocialPieceType,
} from "../types/social_piece";
import { SocialPiecePreview } from "./social_piece_preview";

const SAVE_REQUEST_ID = "admin-social-piece-save";
const STATUS_REQUEST_ID = "admin-social-piece-status";
const ARCHIVE_REQUEST_ID = "admin-social-piece-archive";
const ACCEPTED_IMAGE_TYPES = "image/jpeg,image/png,image/webp";
const DEFAULT_TIME = "12:00";

export const SOCIAL_PIECE_STATUS_COLOR = {
  [SOCIAL_PIECE_STATUS.draft]: "default",
  [SOCIAL_PIECE_STATUS.scheduled]: "info",
  [SOCIAL_PIECE_STATUS.published]: "success",
} as const;

function piecePath(pieceId: string): string {
  return `/admin/social/pieces/${encodeURIComponent(pieceId)}`;
}

interface PieceFormDialogProps {
  copy: SocialCopy;
  /** Piece being edited; null creates a new one. */
  piece: SocialPieceDto | null;
  /** Day preselected for a new piece, `YYYY-MM-DD`. */
  defaultDate: string;
  onClose: () => void;
  onSaved: (piece: SocialPieceDto) => void;
}

/** Mounted only while open, so its fields always start from the piece. */
export function PieceFormDialog({
  copy,
  piece,
  defaultDate,
  onClose,
  onSaved,
}: PieceFormDialogProps) {
  const text = copy.calendar;
  const { cancellableApi, isPending } = useCancellableApiContext();
  const [type, setType] = useState<SocialPieceType>(
    piece?.type ?? SOCIAL_PIECE_TYPE.story,
  );
  const [title, setTitle] = useState(piece?.title ?? "");
  const [scheduledDate, setScheduledDate] = useState(
    piece?.scheduledDate ?? defaultDate,
  );
  const [scheduledTime, setScheduledTime] = useState(
    piece?.scheduledTime ?? DEFAULT_TIME,
  );
  const [caption, setCaption] = useState(piece?.caption ?? "");
  const [feedback, setFeedback] = useState<string | null>(null);
  const busy = isPending(SAVE_REQUEST_ID);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setFeedback(null);
    const input: SocialPieceCreateParams = {
      type,
      title,
      caption,
      scheduledDate,
      scheduledTime,
    };
    try {
      const result = piece
        ? await cancellableApi.patch<
            SocialPieceApiResponse,
            SocialPieceUpdateParams
          >(SAVE_REQUEST_ID, piecePath(piece.id), input, text.form.saved)
        : await cancellableApi.post<
            SocialPieceApiResponse,
            SocialPieceCreateParams
          >(SAVE_REQUEST_ID, "/admin/social/pieces", input, text.form.created);
      if (!result) return;
      onSaved(result.piece);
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
      aria-labelledby="social-piece-form-title"
    >
      <Box component="form" onSubmit={(event) => void submit(event)}>
        <DialogTitle id="social-piece-form-title">
          {piece ? text.form.editTitle : text.form.createTitle}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {feedback && <Alert severity="error">{feedback}</Alert>}
            <TextField
              select
              label={text.form.type}
              value={type}
              onChange={(event) => {
                const next = SOCIAL_PIECE_TYPE_VALUES.find(
                  (value) => value === event.target.value,
                );
                if (next) setType(next);
              }}
              fullWidth
            >
              {SOCIAL_PIECE_TYPE_VALUES.map((value) => (
                <MenuItem key={value} value={value}>
                  {text.types[value]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label={text.form.title}
              placeholder={text.form.titlePlaceholder}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              fullWidth
              slotProps={{
                htmlInput: { maxLength: SOCIAL_PIECE_TITLE_MAX_LENGTH },
              }}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                type="date"
                label={text.form.date}
                value={scheduledDate}
                onChange={(event) => setScheduledDate(event.target.value)}
                required
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                type="time"
                label={text.form.time}
                helperText={text.form.timeHelper}
                value={scheduledTime}
                onChange={(event) => setScheduledTime(event.target.value)}
                required
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>
            <TextField
              label={text.form.caption}
              helperText={text.form.captionHelper}
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              multiline
              minRows={4}
              fullWidth
              slotProps={{
                htmlInput: { maxLength: SOCIAL_PIECE_CAPTION_MAX_LENGTH },
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button disabled={busy} onClick={onClose}>
            {text.form.cancel}
          </Button>
          <Button type="submit" variant="contained" disabled={busy}>
            {piece ? text.form.save : text.form.create}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

interface ArchivePieceDialogProps {
  copy: SocialCopy;
  piece: SocialPieceDto;
  onClose: () => void;
  onArchived: (pieceId: string) => void;
}

export function ArchivePieceDialog({
  copy,
  piece,
  onClose,
  onArchived,
}: ArchivePieceDialogProps) {
  const text = copy.calendar;
  const { cancellableApi, isPending } = useCancellableApiContext();
  const [feedback, setFeedback] = useState<string | null>(null);
  const busy = isPending(ARCHIVE_REQUEST_ID);

  async function confirm(): Promise<void> {
    if (busy) return;
    setFeedback(null);
    try {
      const result = await cancellableApi.delete<
        SocialPieceArchiveApiResponse,
        undefined
      >(
        ARCHIVE_REQUEST_ID,
        piecePath(piece.id),
        undefined,
        text.archive.success,
      );
      if (result) onArchived(result.id);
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
      aria-labelledby="social-piece-archive-title"
    >
      <DialogTitle id="social-piece-archive-title">
        {text.archive.title}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {feedback && <Alert severity="error">{feedback}</Alert>}
          <Typography>
            {text.archive.body.replace("{name}", piece.title)}
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <Button disabled={busy} onClick={onClose}>
          {text.archive.cancel}
        </Button>
        <Button
          color="error"
          variant="contained"
          disabled={busy}
          onClick={() => void confirm()}
        >
          {text.archive.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface UploadProgress {
  current: number;
  total: number;
}

interface PieceDetailDialogProps {
  copy: SocialCopy;
  piece: SocialPieceDto;
  onClose: () => void;
  onChanged: (piece: SocialPieceDto) => void;
  onEdit: (piece: SocialPieceDto) => void;
  onArchive: (piece: SocialPieceDto) => void;
}

/**
 * Everything needed to publish one piece by hand: its images in order, a
 * button that saves them to the device untouched, the text to copy, and the
 * status to keep the calendar honest.
 */
export function PieceDetailDialog({
  copy,
  piece,
  onClose,
  onChanged,
  onEdit,
  onArchive,
}: PieceDetailDialogProps) {
  const text = copy.calendar;
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const { cancellableApi, isPending } = useCancellableApiContext();
  const fileInput = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<UploadProgress | null>(null);
  const [files, setFiles] = useState<File[] | null>(null);
  const [filesFailed, setFilesFailed] = useState(false);
  const statusBusy = isPending(STATUS_REQUEST_ID);
  const full = piece.images.length >= SOCIAL_PIECE_MAX_IMAGES;
  const imageKey = piece.images.map((image) => image.id).join(",");

  // The files are fetched ahead of time so the save button can hand them to
  // the phone's share sheet within the tap itself.
  useEffect(() => {
    const controller = new AbortController();
    setFiles(null);
    setFilesFailed(false);
    if (piece.images.length === 0) return;
    fetchSocialImageFiles(piece.images, piece.title, controller.signal)
      .then(setFiles)
      .catch(() => {
        if (!controller.signal.aborted) setFilesFailed(true);
      });
    return () => controller.abort();
    // Refetch only when the set of images changes, not on every status edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageKey]);

  function notifyError(error: unknown): void {
    enqueueSnackbar(socialErrorMessage(copy, error), {
      variant: "error",
      preventDuplicate: true,
    });
  }

  async function changeStatus(next: SocialPieceStatus | null): Promise<void> {
    if (!next || next === piece.status || statusBusy) return;
    try {
      const result = await cancellableApi.patch<
        SocialPieceApiResponse,
        SocialPieceUpdateParams
      >(
        STATUS_REQUEST_ID,
        piecePath(piece.id),
        { status: next },
        text.feedback.statusSaved,
      );
      if (result) onChanged(result.piece);
    } catch (error) {
      notifyError(error);
    }
  }

  async function uploadImages(chosen: File[]): Promise<void> {
    if (upload) return;
    const room = SOCIAL_PIECE_MAX_IMAGES - piece.images.length;
    const queue = chosen.slice(0, room);
    let done = 0;
    let failure: string | null =
      queue.length < chosen.length
        ? copy.errors.social_piece_image_limit
        : null;
    for (const [index, file] of queue.entries()) {
      setUpload({ current: index + 1, total: queue.length });
      if (file.size > SOCIAL_PIECE_MAX_IMAGE_BYTES) {
        failure = text.feedback.tooLarge.replace(
          "{max}",
          String(SOCIAL_PIECE_MAX_IMAGE_BYTES / (1024 * 1024)),
        );
        break;
      }
      try {
        const form = new FormData();
        // Sent untouched: final images must keep their exact quality.
        form.set("file", file);
        const result = await cancellableApi.post<
          SocialPieceApiResponse,
          FormData
        >(
          `admin-social-piece-upload-${piece.id}-${index}`,
          `${piecePath(piece.id)}/images`,
          form,
        );
        if (!result) break;
        onChanged(result.piece);
        done += 1;
      } catch (error) {
        failure = socialErrorMessage(copy, error);
        break;
      }
    }
    setUpload(null);
    if (failure) {
      enqueueSnackbar(
        text.feedback.uploadPartial
          .replace("{done}", String(done))
          .replace("{total}", String(chosen.length))
          .replace("{error}", failure),
        { variant: done > 0 ? "warning" : "error", preventDuplicate: true },
      );
    } else if (done > 0) {
      enqueueSnackbar(text.feedback.uploadDone, {
        variant: "success",
        preventDuplicate: true,
        autoHideDuration: 1500,
      });
    }
  }

  function filesChosen(event: ChangeEvent<HTMLInputElement>): void {
    const chosen = Array.from(event.target.files ?? []);
    // Reset so choosing the same image again still triggers a change.
    event.target.value = "";
    if (chosen.length > 0) void uploadImages(chosen);
  }

  async function removeImage(image: SocialPieceImageDto): Promise<void> {
    try {
      const result = await cancellableApi.delete<
        SocialPieceApiResponse,
        undefined
      >(
        `admin-social-piece-remove-${image.id}`,
        `${piecePath(piece.id)}/images/${encodeURIComponent(image.id)}`,
        undefined,
        text.feedback.imageRemoved,
      );
      if (result) onChanged(result.piece);
    } catch (error) {
      notifyError(error);
    }
  }

  async function saveImages(): Promise<void> {
    if (!files) return;
    try {
      const result = await saveSocialImageFiles(files);
      if (result === SAVE_IMAGES_RESULT.downloaded)
        enqueueSnackbar(text.feedback.imagesSaved, {
          variant: "success",
          preventDuplicate: true,
        });
    } catch {
      enqueueSnackbar(text.feedback.saveFailed, {
        variant: "error",
        preventDuplicate: true,
      });
    }
  }

  async function copyCaption(): Promise<void> {
    try {
      await navigator.clipboard.writeText(piece.caption);
      enqueueSnackbar(text.feedback.captionCopied, {
        variant: "success",
        preventDuplicate: true,
        autoHideDuration: 1500,
      });
    } catch {
      enqueueSnackbar(text.feedback.copyFailed, {
        variant: "error",
        preventDuplicate: true,
      });
    }
  }

  const isStory = piece.type === SOCIAL_PIECE_TYPE.story;

  return (
    <Dialog
      open
      onClose={onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="lg"
      aria-labelledby="social-piece-detail-title"
    >
      <DialogTitle
        id="social-piece-detail-title"
        sx={{ pr: 7, overflowWrap: "anywhere" }}
      >
        {piece.title}
        <IconButton
          aria-label={text.actions.close}
          onClick={onClose}
          sx={{ position: "absolute", top: 8, right: 8 }}
        >
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={3}
          alignItems={{ xs: "stretch", md: "flex-start" }}
        >
          <Box sx={{ width: { md: 320 }, flexShrink: 0 }}>
            <SocialPiecePreview
              key={`${piece.id}-${piece.type}`}
              copy={copy}
              piece={piece}
            />
          </Box>
          <Stack spacing={2.5} sx={{ flexGrow: 1, minWidth: 0 }}>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <Chip size="small" label={text.types[piece.type]} />
              <Typography>
                {longDayLabel(piece.scheduledDate)} ·{" "}
                {clockLabel(piece.scheduledTime)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                ({text.timeNote})
              </Typography>
            </Stack>

            <Stack spacing={1}>
              <Typography variant="subtitle2" component="h3">
                {text.statusLabel}
              </Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={piece.status}
                disabled={statusBusy}
                onChange={(_event, next: SocialPieceStatus | null) =>
                  void changeStatus(next)
                }
                aria-label={text.statusLabel}
                sx={{ flexWrap: "wrap" }}
              >
                {SOCIAL_PIECE_STATUS_VALUES.map((value) => (
                  <ToggleButton key={value} value={value}>
                    {text.statuses[value]}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <Typography variant="body2" color="text.secondary">
                {text.statusHelper}
              </Typography>
            </Stack>

            <Stack spacing={1}>
              <Typography variant="subtitle2" component="h3">
                {text.imagesTitle}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {text.imagesCount
                  .replace("{count}", String(piece.images.length))
                  .replace("{max}", String(SOCIAL_PIECE_MAX_IMAGES))}
              </Typography>
              {piece.images.length === 0 ? (
                <Typography color="text.secondary">{text.noImages}</Typography>
              ) : (
                <Box
                  component="ol"
                  sx={{
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "repeat(3, 1fr)",
                      sm: "repeat(4, 1fr)",
                      md: "repeat(5, 1fr)",
                    },
                    gap: 1,
                    p: 0,
                    m: 0,
                    listStyle: "none",
                  }}
                >
                  {piece.images.map((image, index) => {
                    const position = String(index + 1);
                    return (
                      <Box
                        component="li"
                        key={image.id}
                        sx={{
                          position: "relative",
                          aspectRatio: isStory ? "9 / 16" : "4 / 5",
                          borderRadius: 1,
                          overflow: "hidden",
                          bgcolor: "action.hover",
                        }}
                      >
                        <Box
                          component="a"
                          href={image.publicUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={text.actions.openImage.replace(
                            "{position}",
                            position,
                          )}
                          sx={{
                            display: "block",
                            width: "100%",
                            height: "100%",
                          }}
                        >
                          <Box
                            component="img"
                            src={image.publicUrl}
                            alt={text.imageAlt
                              .replace("{position}", position)
                              .replace("{title}", piece.title)}
                            loading="lazy"
                            sx={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                              display: "block",
                            }}
                          />
                        </Box>
                        <Box
                          aria-hidden
                          sx={{
                            position: "absolute",
                            top: 4,
                            left: 4,
                            minWidth: 22,
                            px: 0.5,
                            borderRadius: 1,
                            bgcolor: "background.paper",
                            typography: "caption",
                            fontWeight: 700,
                            textAlign: "center",
                          }}
                        >
                          {position}
                        </Box>
                        <IconButton
                          size="small"
                          aria-label={text.actions.removeImage.replace(
                            "{position}",
                            position,
                          )}
                          disabled={upload !== null}
                          onClick={() => void removeImage(image)}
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
                    );
                  })}
                </Box>
              )}
              {upload && (
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  role="status"
                >
                  <CircularProgress size={18} />
                  <Typography variant="body2">
                    {text.feedback.uploading
                      .replace("{current}", String(upload.current))
                      .replace("{total}", String(upload.total))}
                  </Typography>
                </Stack>
              )}
              {filesFailed && (
                <Alert severity="warning">{text.feedback.saveFailed}</Alert>
              )}
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <Button
                  variant="contained"
                  startIcon={<SaveAltOutlined />}
                  disabled={piece.images.length === 0 || !files}
                  onClick={() => void saveImages()}
                >
                  {piece.images.length > 0 && !files && !filesFailed
                    ? text.preparing
                    : text.actions.saveImages}
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<AddPhotoAlternateOutlined />}
                  disabled={full || upload !== null}
                  onClick={() => fileInput.current?.click()}
                >
                  {text.actions.upload}
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES}
                  multiple
                  hidden
                  onChange={filesChosen}
                />
              </Stack>
            </Stack>

            {(!isStory || piece.caption) && (
              <Stack spacing={1}>
                <Typography variant="subtitle2" component="h3">
                  {text.captionTitle}
                </Typography>
                <Typography
                  color={piece.caption ? "text.primary" : "text.secondary"}
                  sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                >
                  {piece.caption || text.noCaption}
                </Typography>
                {piece.caption && (
                  <Box>
                    <Button
                      variant="outlined"
                      startIcon={<ContentCopyOutlined />}
                      onClick={() => void copyCaption()}
                    >
                      {text.actions.copyCaption}
                    </Button>
                  </Box>
                )}
              </Stack>
            )}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <Button
          color="error"
          startIcon={<DeleteOutline />}
          onClick={() => onArchive(piece)}
        >
          {text.actions.archive}
        </Button>
        <Button startIcon={<EditOutlined />} onClick={() => onEdit(piece)}>
          {text.actions.edit}
        </Button>
        <Button onClick={onClose}>{text.actions.close}</Button>
      </DialogActions>
    </Dialog>
  );
}
