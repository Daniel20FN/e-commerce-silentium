/** @jest-environment node */
import { createHash } from "node:crypto";
import { executeMcpTool } from "./mcp_tool_runner";
import { mediaDiagnoseImage } from "./tools/media_diagnose_image";

const url = "https://files.oaiusercontent.com/test?sig=secret";
const blobHost = "oaisdmntprnortheu.blob.core.windows.net";
const signedBlob = `https://${blobHost}/container/photo?sp=r&sr=b&sv=2025-01-05&sig=secret&se=2099-01-01T00%3A00%3A00Z`;
const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
function run(download_url = url, file_id = "private-id") {
  return executeMcpTool(
    mediaDiagnoseImage,
    { file: { download_url, file_id } },
    {
      id: "admin",
      label: "QA",
      role: "admin",
      tokenId: "token",
      scopes: ["read"],
      expiresAt: new Date("2030-01-01"),
    },
  );
}

describe("media_diagnose_image", () => {
  beforeEach(() => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error(url));
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("uses only the exact observed Azure account and preserves the signed query", async () => {
    jest.mocked(fetch).mockResolvedValue(new Response(png));
    const result = await run(signedBlob);
    expect(fetch).toHaveBeenCalledWith(
      new URL(signedBlob),
      expect.objectContaining({
        redirect: "error",
        cache: "no-store",
        credentials: "omit",
        headers: { "Accept-Encoding": "identity" },
      }),
    );
    expect(JSON.stringify(result)).toContain(
      createHash("sha256").update(png).digest("hex"),
    );
    expect(JSON.stringify(result)).not.toMatch(/secret|container|private-id/);
  });
  it.each([
    [signedBlob.split("?")[0], "probe_missing_blob_sas"],
    [signedBlob + "&sig=another", "probe_missing_blob_sas"],
    [signedBlob.replace("sp=r", "sp=rw"), "probe_invalid_blob_scope"],
    [signedBlob.replace("sr=b", "sr=c"), "probe_invalid_blob_scope"],
    [signedBlob.replace("2099", "2001"), "probe_invalid_blob_expiry"],
    [signedBlob + "&comp=list", "probe_invalid_blob_scope"],
    [
      signedBlob.replace(blobHost, blobHost + ".invalid"),
      "probe_blocked_https_host",
    ],
    [
      signedBlob.replace(blobHost, "other.blob.core.windows.net"),
      "probe_azure_account_other",
    ],
  ])("rejects unsafe Azure downloads %#", async (value, code) => {
    const result = JSON.stringify(await run(value));
    expect(result).toContain(code);
    expect(result).not.toContain("secret");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("reports Azure denial without disclosing its response", async () => {
    jest
      .mocked(fetch)
      .mockResolvedValue(new Response("secret", { status: 403 }));
    const result = JSON.stringify(await run(signedBlob));
    expect(result).toContain("probe_blob_access_denied");
    expect(result).not.toContain("secret");
  });

  it("reads a split signature without optional metadata and hashes the complete file", async () => {
    jest.mocked(fetch).mockResolvedValue(
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(png.slice(0, 3));
            controller.enqueue(png.slice(3));
            controller.close();
          },
        }),
      ),
    );
    const result = await run();
    expect(fetch).toHaveBeenCalledWith(
      new URL(url),
      expect.objectContaining({
        cache: "no-store",
        redirect: "error",
        credentials: "omit",
      }),
    );
    expect(result.content).toEqual([
      {
        type: "text",
        text: JSON.stringify({
          data: {
            mimeType: "image/png",
            bytes: png.length,
            sha256: createHash("sha256").update(png).digest("hex"),
            stored: false,
          },
        }),
      },
    ]);
  });
  it.each([
    ["http://files.openai.com/a", "probe_not_https"],
    ["https://127.0.0.1/", "probe_blocked_https_host"],
    [
      "https://files.oaiusercontent.com.example.org",
      "probe_blocked_https_host",
    ],
    ["https://user@files.openai.com/a", "probe_unsafe_authority"],
    ["https://files.openai.com:8080/a", "probe_unsafe_authority"],
    ["not a URL", "probe_invalid_reference"],
    ["/mnt/data/secret.jpg", "probe_local_path"],
    ["C:/secret.jpg", "probe_local_path"],
    ["file:///secret", "probe_local_path"],
    ["sandbox:/mnt/data/secret", "probe_sandbox_path"],
    ["file-service://secret", "probe_internal_reference"],
    [
      "https://extra.account.blob.core.windows.net/a?sig=secret",
      "probe_blocked_azure_blob",
    ],
    [
      "https://qastore123.blob.core.windows.net/secret?sig=secret",
      "probe_azure_account_qastore123",
    ],
    ["https://chatgpt.com/secret", "probe_blocked_chatgpt"],
    ["https://api.openai.com/secret", "probe_blocked_openai"],
  ])("blocks %s before fetching", async (value, code) => {
    const result = JSON.stringify(await run(value));
    expect(result).toContain(code);
    expect(result).not.toContain(value);
    expect(result).not.toMatch(/secret|private-id/);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("requires a real file parameter shape", async () => {
    expect((await run(url, "")).isError).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not echo signed URLs or identifiers on failure", async () => {
    const result = JSON.stringify(await run());
    expect(result).toContain("file_download_failed");
    expect(result).not.toMatch(/secret|private-id/);
  });
  it.each([
    [
      new Response("html", { headers: { "Content-Type": "image/png" } }),
      "unsupported_image_type",
    ],
    [
      new Response(png, { headers: { "Content-Length": "9999999" } }),
      "file_too_large",
    ],
    [new Response(new Uint8Array(5242881)), "file_too_large"],
    [
      new Response(png, { headers: { "Content-Length": "100" } }),
      "incomplete_file",
    ],
    [new Response(null, { status: 403 }), "file_download_failed"],
  ])("rejects invalid responses %#", async (response, code) => {
    jest.mocked(fetch).mockResolvedValue(response);
    expect(JSON.stringify(await run())).toContain(code);
  });
});
