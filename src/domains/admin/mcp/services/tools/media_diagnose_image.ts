import { detectImageSignature } from "@/domains/admin/media/services/catalog_image_storage";
import { ADMIN_STORAGE_MAX_IMAGE_FILE_SIZE_BYTES as limit } from "@/domains/admin/storage/types/shared";
import { createHash } from "node:crypto";
import { z } from "zod";
import { McpToolError } from "../mcp_errors";
import { defineReadTool } from "../mcp_tool_types";

const chatGptBlobHost = "oaisdmntprnortheu.blob.core.windows.net";

function validateBlobRead(url: URL): void {
  const query = url.searchParams;
  for (const key of ["sp", "sr", "sv", "sig", "se"]) {
    if (query.getAll(key).length !== 1 || !query.get(key)?.trim())
      throw new McpToolError("validation_error", "probe_missing_blob_sas");
  }
  if (
    query.get("sr") !== "b" ||
    query.get("sp") !== "r" ||
    query.has("comp") ||
    query.has("restype") ||
    !/^\/[^/]+\/.+/.test(url.pathname)
  )
    throw new McpToolError("validation_error", "probe_invalid_blob_scope");
  const expiry = Date.parse(query.get("se") ?? "");
  if (!Number.isFinite(expiry) || expiry <= Date.now())
    throw new McpToolError("validation_error", "probe_invalid_blob_expiry");
}

function trustedDownload(value: string): URL {
  const ref = value.trim();
  if (/^(?:[/\\]|[a-z]:[/\\]|file:)/i.test(ref))
    throw new McpToolError("validation_error", "probe_local_path");
  const url = URL.parse(ref);
  if (!url)
    throw new McpToolError("validation_error", "probe_invalid_reference");
  if (url.protocol === "sandbox:")
    throw new McpToolError("validation_error", "probe_sandbox_path");
  if (
    ["file-service:", "attachment:", "sediment:", "blob:"].includes(
      url.protocol,
    )
  )
    throw new McpToolError("validation_error", "probe_internal_reference");
  if (url.protocol !== "https:")
    throw new McpToolError("validation_error", "probe_not_https");
  if (url.port || url.username || url.password)
    throw new McpToolError("validation_error", "probe_unsafe_authority");
  const host = url.hostname;
  if (host === chatGptBlobHost) {
    validateBlobRead(url);
    return url;
  }
  if (host === "files.openai.com" || host.endsWith(".oaiusercontent.com"))
    return url;
  const account = /^([a-z0-9]{3,24})\.blob\.core\.windows\.net$/.exec(
    host,
  )?.[1];
  if (account)
    throw new McpToolError(
      "validation_error",
      `probe_azure_account_${account}`,
    );
  if (host.endsWith(".blob.core.windows.net"))
    throw new McpToolError("validation_error", "probe_blocked_azure_blob");
  if (host === "chatgpt.com" || host.endsWith(".chatgpt.com"))
    throw new McpToolError("validation_error", "probe_blocked_chatgpt");
  if (host === "openai.com" || host.endsWith(".openai.com"))
    throw new McpToolError("validation_error", "probe_blocked_openai");
  throw new McpToolError("validation_error", "probe_blocked_https_host");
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
    if (response.status === 403 && url.hostname === chatGptBlobHost)
      throw new McpToolError("invalid_state", "probe_blob_access_denied");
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
    "File transfer diagnostic v4. Only for explicit tests. Pass one native ChatGPT file (up to 5 MiB) without saving it. Returns signature type, bytes and SHA-256 or a safe rejection code. Report that code verbatim. Never invent file references or substitute a different image.",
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
