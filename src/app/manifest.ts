import { getDictionary } from "@/dictionary/services/get-dictionary";
import { storeManifest } from "@/domains/storefront/services/web_app_manifest";
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return storeManifest(getDictionary("es"));
}
