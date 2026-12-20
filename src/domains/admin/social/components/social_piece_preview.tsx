"use client";

import {
  BookmarkBorder,
  ChatBubbleOutline,
  ChevronLeft,
  ChevronRight,
  FavoriteBorder,
  MoreHoriz,
  SendOutlined,
} from "@mui/icons-material";
import { Box, ButtonBase, IconButton, Stack, Typography } from "@mui/material";
import { useState } from "react";
import type { SocialCopy } from "../services/social_copy";
import { SOCIAL_PIECE_TYPE, type SocialPieceDto } from "../types/social_piece";

const AVATAR_SRC = "/pwa/tienda-192.png";
const CAPTION_PREVIEW_LENGTH = 110;
/** Instagram's own surfaces: fixed so the mock reads the same in any theme. */
const INK = "#0f1419";
const PAPER = "#ffffff";

interface SocialPiecePreviewProps {
  copy: SocialCopy;
  piece: SocialPieceDto;
}

function Avatar({ size }: { size: number }) {
  return (
    <Box
      component="img"
      src={AVATAR_SRC}
      alt=""
      sx={{
        width: size,
        height: size,
        borderRadius: "50%",
        flexShrink: 0,
        border: "1px solid rgba(0,0,0,0.12)",
      }}
    />
  );
}

/**
 * Approximate mock of how a piece will look on Instagram: stories full screen
 * with their progress bars, posts as a carousel with their caption. It only
 * frames the stored images; nothing here is sent anywhere.
 */
export function SocialPiecePreview({ copy, piece }: SocialPiecePreviewProps) {
  const text = copy.calendar.preview;
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const total = piece.images.length;
  // Images can be removed while the preview is open.
  const current = Math.min(index, Math.max(total - 1, 0));
  const image = piece.images[current];
  const story = piece.type === SOCIAL_PIECE_TYPE.story;
  const positionLabel = text.position
    .replace("{current}", String(current + 1))
    .replace("{total}", String(total));

  const go = (step: number): void =>
    setIndex(Math.min(Math.max(current + step, 0), total - 1));

  const arrows = total > 1 && (
    <>
      {current > 0 && (
        <IconButton
          size="small"
          aria-label={text.previous}
          onClick={() => go(-1)}
          sx={{
            position: "absolute",
            top: "50%",
            left: 6,
            transform: "translateY(-50%)",
            bgcolor: "rgba(255,255,255,0.85)",
            color: INK,
            "&:hover": { bgcolor: PAPER },
          }}
        >
          <ChevronLeft fontSize="small" />
        </IconButton>
      )}
      {current < total - 1 && (
        <IconButton
          size="small"
          aria-label={text.next}
          onClick={() => go(1)}
          sx={{
            position: "absolute",
            top: "50%",
            right: 6,
            transform: "translateY(-50%)",
            bgcolor: "rgba(255,255,255,0.85)",
            color: INK,
            "&:hover": { bgcolor: PAPER },
          }}
        >
          <ChevronRight fontSize="small" />
        </IconButton>
      )}
    </>
  );

  const picture = image ? (
    <Box
      component="img"
      src={image.publicUrl}
      alt={positionLabel}
      sx={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        display: "block",
      }}
    />
  ) : (
    <Stack
      alignItems="center"
      justifyContent="center"
      sx={{ width: "100%", height: "100%", p: 2, bgcolor: "#e9e9e9" }}
    >
      <Typography variant="body2" textAlign="center" sx={{ color: "#555" }}>
        {text.empty}
      </Typography>
    </Stack>
  );

  const caption = piece.caption;
  const long = caption.length > CAPTION_PREVIEW_LENGTH;
  const shownCaption =
    long && !expanded
      ? `${caption.slice(0, CAPTION_PREVIEW_LENGTH).trimEnd()}…`
      : caption;

  return (
    <Stack spacing={1} alignItems="center">
      <Box
        role="group"
        aria-label={text.title}
        sx={{
          width: "100%",
          maxWidth: story ? 260 : 320,
          borderRadius: 3,
          overflow: "hidden",
          border: "1px solid rgba(0,0,0,0.18)",
          bgcolor: story ? "#000" : PAPER,
          color: INK,
        }}
      >
        {story ? (
          <Box sx={{ position: "relative", aspectRatio: "9 / 16" }}>
            {picture}
            <Box
              sx={{
                position: "absolute",
                inset: "0 0 auto 0",
                p: 1,
                background: "linear-gradient(rgba(0,0,0,0.35), rgba(0,0,0,0))",
              }}
            >
              <Stack direction="row" spacing={0.5} aria-hidden>
                {Array.from({ length: Math.max(total, 1) }, (_, bar) => (
                  <Box
                    key={bar}
                    sx={{
                      flex: 1,
                      height: 2,
                      borderRadius: 1,
                      bgcolor:
                        bar <= current ? PAPER : "rgba(255,255,255,0.45)",
                    }}
                  />
                ))}
              </Stack>
              <Stack
                direction="row"
                spacing={0.75}
                alignItems="center"
                sx={{ pt: 0.75 }}
              >
                <Avatar size={24} />
                <Typography
                  variant="caption"
                  sx={{ color: PAPER, fontWeight: 600 }}
                >
                  {text.username}
                </Typography>
              </Stack>
            </Box>
            {arrows}
            <Box
              aria-hidden
              sx={{
                position: "absolute",
                inset: "auto 10px 10px 10px",
                px: 1.5,
                py: 0.5,
                borderRadius: 5,
                border: "1px solid rgba(255,255,255,0.8)",
                color: PAPER,
                typography: "caption",
              }}
            >
              {text.storyReply}
            </Box>
          </Box>
        ) : (
          <>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ px: 1.25, py: 1 }}
            >
              <Avatar size={28} />
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, flexGrow: 1, color: INK }}
              >
                {text.username}
              </Typography>
              <MoreHoriz fontSize="small" aria-hidden />
            </Stack>
            <Box sx={{ position: "relative", aspectRatio: "4 / 5" }}>
              {picture}
              {arrows}
              {total > 1 && (
                <Box
                  aria-hidden
                  sx={{
                    position: "absolute",
                    top: 8,
                    right: 8,
                    px: 0.75,
                    borderRadius: 3,
                    bgcolor: "rgba(0,0,0,0.6)",
                    color: PAPER,
                    typography: "caption",
                  }}
                >
                  {current + 1}/{total}
                </Box>
              )}
            </Box>
            <Stack
              direction="row"
              spacing={1.25}
              alignItems="center"
              aria-hidden
              sx={{ px: 1.25, pt: 1 }}
            >
              <FavoriteBorder fontSize="small" />
              <ChatBubbleOutline fontSize="small" />
              <SendOutlined fontSize="small" />
              <Stack
                direction="row"
                spacing={0.5}
                justifyContent="center"
                sx={{ flexGrow: 1 }}
              >
                {total > 1 &&
                  Array.from({ length: total }, (_, dot) => (
                    <Box
                      key={dot}
                      sx={{
                        width: 5,
                        height: 5,
                        borderRadius: "50%",
                        bgcolor: dot === current ? "#3897f0" : "#c7c7c7",
                      }}
                    />
                  ))}
              </Stack>
              <BookmarkBorder fontSize="small" />
            </Stack>
            <Box sx={{ px: 1.25, pt: 0.75, pb: 1.25 }}>
              <Typography
                variant="body2"
                sx={{
                  color: INK,
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                }}
              >
                <Box component="span" sx={{ fontWeight: 600 }}>
                  {text.username}
                </Box>{" "}
                {shownCaption}
                {long && (
                  <>
                    {" "}
                    <ButtonBase
                      onClick={() => setExpanded((value) => !value)}
                      sx={{
                        color: "#737373",
                        typography: "body2",
                        verticalAlign: "baseline",
                      }}
                    >
                      {expanded ? text.less : text.more}
                    </ButtonBase>
                  </>
                )}
              </Typography>
            </Box>
          </>
        )}
      </Box>
      {total > 1 && (
        <Typography variant="caption" color="text.secondary" aria-live="polite">
          {positionLabel}
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary" textAlign="center">
        {text.note}
      </Typography>
    </Stack>
  );
}
