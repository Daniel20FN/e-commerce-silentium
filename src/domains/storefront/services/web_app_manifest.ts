import type { Dictionary } from "@/dictionary/services/get-dictionary";
import { brandColors } from "@/styles/brand_colors";
import type { MetadataRoute } from "next";

/**
 * Install manifests ("add to home screen"). There are two apps on the same
 * origin: the public store and the admin panel, told apart by their `id`,
 * start page and icon. No service worker is registered: installing only adds
 * a launcher, and nothing is cached, so stock, prices and sessions always
 * come live from the server.
 */
export const PANEL_MANIFEST_PATH = "/panel.webmanifest";

const WEB_APP = {
  store: "tienda",
  panel: "panel",
} as const;

type WebApp = (typeof WEB_APP)[keyof typeof WEB_APP];

function icons(app: WebApp): NonNullable<MetadataRoute.Manifest["icons"]> {
  return [
    { src: `/pwa/${app}-192.png`, sizes: "192x192", type: "image/png" },
    { src: `/pwa/${app}-512.png`, sizes: "512x512", type: "image/png" },
    {
      src: `/pwa/${app}-maskable-512.png`,
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ];
}

export function storeManifest(dictionary: Dictionary): MetadataRoute.Manifest {
  const copy = dictionary.storefront.install;
  return {
    id: "/",
    name: copy.name,
    short_name: copy.shortName,
    description: copy.description,
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: brandColors.ivory,
    theme_color: brandColors.ivory,
    icons: icons(WEB_APP.store),
  };
}

export function panelManifest(dictionary: Dictionary): MetadataRoute.Manifest {
  const copy = dictionary.admin.install;
  return {
    id: "/admin",
    name: copy.name,
    short_name: copy.shortName,
    description: copy.description,
    lang: "es",
    start_url: "/admin",
    // The sign-in page lives outside /admin and must open inside the app.
    scope: "/",
    display: "standalone",
    background_color: brandColors.ivory,
    theme_color: brandColors.ivory,
    icons: icons(WEB_APP.panel),
  };
}
