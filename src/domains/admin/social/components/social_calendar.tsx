"use client";

import { useCancellableApiContext } from "@/context/use_cancellable_api_context";
import { Add, ChevronLeft, ChevronRight } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import {
  clockLabel,
  longDayLabel,
  monthTitle,
  type SocialCopy,
} from "../services/social_copy";
import { addMonths, monthGridWeeks, monthOf } from "../services/social_month";
import type { SocialPiecesListParams } from "../types/api_params";
import type { SocialPiecesListApiResponse } from "../types/api_responses";
import {
  SOCIAL_PIECE_STATUS,
  SOCIAL_PIECE_TYPE,
  type SocialPieceDto,
} from "../types/social_piece";
import {
  ArchivePieceDialog,
  PieceDetailDialog,
  PieceFormDialog,
  SOCIAL_PIECE_STATUS_COLOR,
} from "./social_piece_dialogs";
import { SocialRemindersControl } from "./social_reminders_control";

const LIST_REQUEST_ID = "admin-social-pieces-list";
/** Same query name the reminder notification uses for its link. */
const LINKED_PIECE_PARAM = "pieza";

/** Reads the piece a notification pointed at, once, and tidies the address. */
function takeLinkedPieceId(): string | null {
  const url = new URL(window.location.href);
  const pieceId = url.searchParams.get(LINKED_PIECE_PARAM);
  if (!pieceId) return null;
  url.searchParams.delete(LINKED_PIECE_PARAM);
  window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  return pieceId;
}

type CalendarDialog =
  | { kind: "detail"; pieceId: string }
  | { kind: "create"; date: string }
  | { kind: "edit"; piece: SocialPieceDto }
  | { kind: "archive"; piece: SocialPieceDto };

interface PieceButtonProps {
  copy: SocialCopy;
  piece: SocialPieceDto;
  /** Compact rows fit inside a day cell of the month grid. */
  compact: boolean;
  onOpen: (piece: SocialPieceDto) => void;
}

function PieceButton({ copy, piece, compact, onOpen }: PieceButtonProps) {
  const text = copy.calendar;
  const cover = piece.images[0];
  const story = piece.type === SOCIAL_PIECE_TYPE.story;
  const published = piece.status === SOCIAL_PIECE_STATUS.published;
  const thumbWidth = compact ? 22 : 48;
  return (
    <ButtonBase
      onClick={() => onOpen(piece)}
      aria-label={text.pieceLabel
        .replace("{type}", text.types[piece.type])
        .replace("{title}", piece.title)
        .replace("{time}", clockLabel(piece.scheduledTime))
        .replace("{status}", text.statuses[piece.status])}
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: compact ? 0.75 : 1.5,
        width: "100%",
        p: compact ? 0.5 : 1,
        borderRadius: 1,
        border: 1,
        borderColor: "divider",
        borderLeftWidth: 3,
        borderLeftColor:
          piece.status === SOCIAL_PIECE_STATUS.draft
            ? "text.disabled"
            : `${SOCIAL_PIECE_STATUS_COLOR[piece.status]}.main`,
        bgcolor: "background.paper",
        textAlign: "left",
        opacity: published ? 0.7 : 1,
        "&:hover": { bgcolor: "action.hover" },
      }}
    >
      <Box
        sx={{
          flexShrink: 0,
          width: thumbWidth,
          aspectRatio: story ? "9 / 16" : "4 / 5",
          borderRadius: 0.5,
          overflow: "hidden",
          bgcolor: "action.selected",
        }}
      >
        {cover && (
          <Box
            component="img"
            src={cover.publicUrl}
            alt=""
            loading="lazy"
            sx={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
        )}
      </Box>
      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Typography
          variant={compact ? "caption" : "body2"}
          color="text.secondary"
          noWrap
          sx={{ display: "block", lineHeight: 1.3 }}
        >
          {clockLabel(piece.scheduledTime)} · {text.types[piece.type]}
        </Typography>
        <Typography
          variant={compact ? "caption" : "body1"}
          noWrap
          sx={{ display: "block", fontWeight: 600, lineHeight: 1.3 }}
        >
          {piece.title}
        </Typography>
      </Box>
      {!compact && (
        <Chip
          size="small"
          color={SOCIAL_PIECE_STATUS_COLOR[piece.status]}
          label={text.statuses[piece.status]}
          sx={{ flexShrink: 0 }}
        />
      )}
    </ButtonBase>
  );
}

/**
 * Publishing calendar: what has to go out each day, in Colombia time. It is
 * a reference for a person who publishes by hand; nothing is posted from here.
 */
export function SocialCalendar({ copy }: { copy: SocialCopy }) {
  const text = copy.calendar;
  const { cancellableApi } = useCancellableApiContext();
  /** Null until the server says which month is the current one. */
  const [month, setMonth] = useState<string | null>(null);
  const [today, setToday] = useState<string | null>(null);
  const [pieces, setPieces] = useState<SocialPieceDto[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [dialog, setDialog] = useState<CalendarDialog | null>(null);

  useEffect(() => {
    let active = true;
    cancellableApi
      .get<SocialPiecesListApiResponse, SocialPiecesListParams>(
        LIST_REQUEST_ID,
        "/admin/social/pieces",
        month ? { month } : {},
      )
      .then((result) => {
        if (!active || !result) return;
        setPieces(result.pieces);
        setToday(result.today);
        setMonth(result.month);
        setLoadFailed(false);
        // A reminder notification links straight to its piece.
        const linked = takeLinkedPieceId();
        if (linked && result.pieces.some((item) => item.id === linked))
          setDialog({ kind: "detail", pieceId: linked });
      })
      .catch((error: unknown) => {
        if (!active || (error instanceof Error && error.name === "AbortError"))
          return;
        setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [cancellableApi, month, reloadCount]);

  function showMonth(next: string): void {
    if (next === month) return;
    setPieces(null);
    setLoadFailed(false);
    setMonth(next);
  }

  function replacePiece(updated: SocialPieceDto): void {
    setPieces(
      (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)) ??
        null,
    );
  }

  /** A saved piece may be new or may have moved to another day or month. */
  function pieceSaved(saved: SocialPieceDto): void {
    setDialog({ kind: "detail", pieceId: saved.id });
    setPieces((current) => {
      if (!current) return current;
      const others = current.filter((item) => item.id !== saved.id);
      return [...others, saved].sort((a, b) =>
        `${a.scheduledDate} ${a.scheduledTime}`.localeCompare(
          `${b.scheduledDate} ${b.scheduledTime}`,
        ),
      );
    });
    const savedMonth = monthOf(saved.scheduledDate);
    if (savedMonth !== month) showMonth(savedMonth);
  }

  const weeks = month ? monthGridWeeks(month) : [];
  const piecesOn = (day: string): SocialPieceDto[] =>
    pieces?.filter((item) => item.scheduledDate === day) ?? [];
  const agendaDays = weeks
    .flat()
    .filter((day) => piecesOn(day).length > 0 || day === today);
  const detailPiece =
    dialog?.kind === "detail"
      ? (pieces?.find((item) => item.id === dialog.pieceId) ?? null)
      : null;
  const defaultDate =
    today && month && monthOf(today) === month
      ? today
      : month
        ? `${month}-01`
        : "";

  return (
    <Stack spacing={2.5}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "flex-start" }}
      >
        <Typography color="text.secondary" sx={{ maxWidth: 720 }}>
          {text.intro}
        </Typography>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          alignItems={{ xs: "stretch", sm: "flex-start" }}
          sx={{ flexShrink: 0 }}
        >
          <SocialRemindersControl copy={copy} />
          <Button
            variant="contained"
            startIcon={<Add />}
            disabled={!month}
            onClick={() => setDialog({ kind: "create", date: defaultDate })}
          >
            {text.newPiece}
          </Button>
        </Stack>
      </Stack>

      <Stack direction="row" spacing={1} alignItems="center">
        <IconButton
          aria-label={text.previousMonth}
          disabled={!month}
          onClick={() => month && showMonth(addMonths(month, -1))}
        >
          <ChevronLeft />
        </IconButton>
        <Typography
          variant="h6"
          component="h2"
          aria-live="polite"
          sx={{ flexGrow: { xs: 1, sm: 0 }, minWidth: { sm: 220 } }}
          textAlign="center"
        >
          {month ? monthTitle(month) : ""}
        </Typography>
        <IconButton
          aria-label={text.nextMonth}
          disabled={!month}
          onClick={() => month && showMonth(addMonths(month, 1))}
        >
          <ChevronRight />
        </IconButton>
        <Button
          size="small"
          disabled={!today || (month !== null && monthOf(today) === month)}
          onClick={() => today && showMonth(monthOf(today))}
        >
          {text.today}
        </Button>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ display: { xs: "none", sm: "block" }, pl: 1 }}
        >
          {text.timeNote}
        </Typography>
      </Stack>

      {pieces === null && !loadFailed && (
        <Stack direction="row" spacing={1} alignItems="center" role="status">
          <CircularProgress size={20} />
          <Typography>{text.loading}</Typography>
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
              {text.retry}
            </Button>
          }
        >
          {text.errorTitle}
        </Alert>
      )}

      {pieces !== null && month && (
        <>
          {/* Phones and narrow screens: the days that have something. */}
          <Stack spacing={2} sx={{ display: { xs: "flex", md: "none" } }}>
            {pieces.length === 0 && (
              <Typography color="text.secondary">{text.emptyMonth}</Typography>
            )}
            {agendaDays.map((day) => {
              const dayPieces = piecesOn(day);
              const label = longDayLabel(day);
              return (
                <Stack key={day} component="section" spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography
                      variant="subtitle1"
                      component="h3"
                      fontWeight={600}
                    >
                      {label}
                    </Typography>
                    {day === today && (
                      <Chip size="small" color="primary" label={text.today} />
                    )}
                  </Stack>
                  <Stack
                    component="ul"
                    spacing={1}
                    sx={{ p: 0, m: 0, listStyle: "none" }}
                    aria-label={text.dayLabel.replace("{day}", label)}
                  >
                    {dayPieces.map((piece) => (
                      <Box component="li" key={piece.id}>
                        <PieceButton
                          copy={copy}
                          piece={piece}
                          compact={false}
                          onOpen={(target) =>
                            setDialog({ kind: "detail", pieceId: target.id })
                          }
                        />
                      </Box>
                    ))}
                  </Stack>
                </Stack>
              );
            })}
          </Stack>

          {/* Tablets and desktops: the whole month, Monday to Sunday. */}
          <Paper
            variant="outlined"
            sx={{ display: { xs: "none", md: "block" }, overflow: "hidden" }}
          >
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              }}
            >
              {text.weekdays.map((weekday) => (
                <Typography
                  key={weekday}
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    px: 1,
                    py: 0.75,
                    fontWeight: 600,
                    borderBottom: 1,
                    borderColor: "divider",
                  }}
                >
                  {weekday}
                </Typography>
              ))}
              {weeks.flat().map((day, index) => {
                const outside = monthOf(day) !== month;
                const isToday = day === today;
                const label = longDayLabel(day);
                return (
                  <Stack
                    key={day}
                    component="section"
                    aria-label={text.dayLabel.replace("{day}", label)}
                    spacing={0.5}
                    sx={{
                      minHeight: { md: 112, lg: 132, xl: 156 },
                      p: 0.75,
                      borderTop: index >= 7 ? 1 : 0,
                      borderLeft: index % 7 === 0 ? 0 : 1,
                      borderColor: "divider",
                      bgcolor: outside ? "action.hover" : "transparent",
                    }}
                  >
                    <Box
                      sx={{
                        alignSelf: "flex-start",
                        minWidth: 24,
                        px: 0.5,
                        borderRadius: 1,
                        typography: "caption",
                        fontWeight: isToday ? 700 : 500,
                        textAlign: "center",
                        color: isToday
                          ? "primary.contrastText"
                          : outside
                            ? "text.disabled"
                            : "text.secondary",
                        bgcolor: isToday ? "primary.main" : "transparent",
                      }}
                    >
                      {Number(day.slice(8))}
                    </Box>
                    {piecesOn(day).map((piece) => (
                      <PieceButton
                        key={piece.id}
                        copy={copy}
                        piece={piece}
                        compact
                        onOpen={(target) =>
                          setDialog({ kind: "detail", pieceId: target.id })
                        }
                      />
                    ))}
                  </Stack>
                );
              })}
            </Box>
          </Paper>
        </>
      )}

      {detailPiece && (
        <PieceDetailDialog
          copy={copy}
          piece={detailPiece}
          onClose={() => setDialog(null)}
          onChanged={replacePiece}
          onEdit={(piece) => setDialog({ kind: "edit", piece })}
          onArchive={(piece) => setDialog({ kind: "archive", piece })}
        />
      )}
      {(dialog?.kind === "create" || dialog?.kind === "edit") && (
        <PieceFormDialog
          copy={copy}
          piece={dialog.kind === "edit" ? dialog.piece : null}
          defaultDate={dialog.kind === "create" ? dialog.date : ""}
          onClose={() => setDialog(null)}
          onSaved={pieceSaved}
        />
      )}
      {dialog?.kind === "archive" && (
        <ArchivePieceDialog
          copy={copy}
          piece={dialog.piece}
          onClose={() => setDialog(null)}
          onArchived={(id) => {
            setDialog(null);
            setPieces(
              (current) => current?.filter((item) => item.id !== id) ?? null,
            );
          }}
        />
      )}
    </Stack>
  );
}
