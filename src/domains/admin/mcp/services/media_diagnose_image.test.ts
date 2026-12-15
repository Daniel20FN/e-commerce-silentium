/** @jest-environment node */
import { createHash } from "node:crypto";
import { executeMcpTool } from "./mcp_tool_runner";
import { mediaDiagnoseImage } from "./tools/media_diagnose_image";

const url = "https://files.oaiusercontent.com/test?sig=secret";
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
    "http://files.openai.com/a",
    "https://127.0.0.1/",
    "https://files.oaiusercontent.com.example.org",
    "https://user@files.openai.com/a",
    "https://files.openai.com:8080/a",
    "not a URL",
  ])("blocks %s before fetching", async (value) => {
    expect(JSON.stringify(await run(value))).toContain("untrusted_file_origin");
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
