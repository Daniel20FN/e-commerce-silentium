import { detectImageSignature } from "@/domains/admin/media/services/catalog_image_storage";
import { ADMIN_STORAGE_MAX_IMAGE_FILE_SIZE_BYTES as limit } from "@/domains/admin/storage/types/shared";
import { createHash } from "node:crypto";
import { z } from "zod";
import { McpToolError } from "../mcp_errors";
import { defineReadTool } from "../mcp_tool_types";

function trustedDownload(value: string): URL {
  const url = URL.parse(value);
  if (
    !url ||
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !(
      url.hostname === "files.openai.com" ||
      url.hostname.endsWith(".oaiusercontent.com")
    )
  ) {
    throw new McpToolError("validation_error", "untrusted_file_origin");
  }
  return url;
}

async function diagnoseImage(value: string) {
  const url = trustedDownload(value);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: controller.signal,
      headers: { "Accept-Encoding": "identity" },
    });
    if (response.status !== 200 || !response.body)
      throw new McpToolError("invalid_state", "file_download_failed");
    const declared = Number(response.headers.get("content-length"));
    if (declared > limit)
      throw new McpToolError("validation_error", "file_too_large");
    const hash = createHash("sha256");
    const header = new Uint8Array(64);
    const reader = response.body.getReader();
    let bytes = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (bytes + chunk.value.length > limit)
        throw new McpToolError("validation_error", "file_too_large");
      if (bytes < header.length)
        header.set(chunk.value.subarray(0, header.length - bytes), bytes);
      bytes += chunk.value.length;
      hash.update(chunk.value);
    }
    if (
      declared &&
      !response.headers.has("content-encoding") &&
      declared !== bytes
    )
      throw new McpToolError("invalid_state", "incomplete_file");
    const mimeType = detectImageSignature(header.subarray(0, bytes));
    if (!mimeType)
      throw new McpToolError("validation_error", "unsupported_image_type");
    return { mimeType, bytes, sha256: hash.digest("hex"), stored: false };
  } catch (error) {
    if (error instanceof McpToolError) throw error;
    throw new McpToolError(
      "invalid_state",
      controller.signal.aborted
        ? "file_download_timeout"
        : "file_download_failed",
    );
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

export const mediaDiagnoseImage = defineReadTool({
  name: "media_diagnose_image",
  group: "media",
  title: "Diagnose image transfer",
  description:
    "Only for an explicit file transfer test. Read one ChatGPT file (up to 5 MiB) without saving it. Returns signature type, bytes and SHA-256, not visual verification. Never invent file references or substitute a different image.",
  openWorld: true,
  fileParams: ["file"],
  inputSchema: z.strictObject({
    file: z.strictObject({
      download_url: z.string().min(1).max(16384),
      file_id: z.string().trim().min(1).max(512),
      mime_type: z.string().optional(),
      file_name: z.string().optional(),
    }),
  }),
  handler: ({ file }) => diagnoseImage(file.download_url),
});
