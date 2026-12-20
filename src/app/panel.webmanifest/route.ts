import { getDictionary } from "@/dictionary/services/get-dictionary";
import { panelManifest } from "@/domains/storefront/services/web_app_manifest";

export const dynamic = "force-static";

/** Public by design: browsers fetch install manifests without cookies. */
export function GET(): Response {
  return new Response(JSON.stringify(panelManifest(getDictionary("es"))), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
