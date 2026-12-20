import { getDictionary } from "@/dictionary/services/get-dictionary";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { panelManifest, storeManifest } from "./web_app_manifest";

describe("install manifests", () => {
  const dictionary = getDictionary("es");
  const store = storeManifest(dictionary);
  const panel = panelManifest(dictionary);

  it("are two separate apps on the same origin", () => {
    expect(store.id).not.toBe(panel.id);
    expect(store.start_url).toBe("/");
    expect(panel.start_url).toBe("/admin");
    expect(store.display).toBe("standalone");
    expect(panel.display).toBe("standalone");
  });

  it.each([
    ["store", store],
    ["panel", panel],
  ])("%s ships 192, 512 and maskable icons that exist", (_name, manifest) => {
    const icons = manifest.icons ?? [];
    expect(icons.map((icon) => icon.sizes)).toEqual([
      "192x192",
      "512x512",
      "512x512",
    ]);
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);
    for (const icon of icons)
      expect(existsSync(join(process.cwd(), "public", icon.src))).toBe(true);
  });
});
