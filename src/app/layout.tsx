import { SiteAnalytics } from "@/components/site_analytics";
import { getDictionary } from "@/dictionary/services/get-dictionary";
import {
  NO_INDEX,
  searchIndexingEnabled,
  STOREFRONT_ORIGIN,
} from "@/domains/storefront/services/seo_rules";
import { brandColors } from "@/styles/brand_colors";
import { resolveThemeMode } from "@/styles/theme_mode";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Providers } from "./providers";

export const metadata: Metadata = {
  metadataBase: new URL(STOREFRONT_ORIGIN),
  ...(!searchIndexingEnabled() ? { robots: NO_INDEX } : {}),
  title: {
    default: getDictionary("es").storefront.brandTitle,
    template: getDictionary("es").storefront.titleTemplate,
  },
  description: getDictionary("es").storefront.brandDescription,
  appleWebApp: {
    capable: true,
    title: getDictionary("es").storefront.install.shortName,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: brandColors.ivory },
    { media: "(prefers-color-scheme: dark)", color: brandColors.darkCanvas },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialTheme = resolveThemeMode((await cookies()).get("theme")?.value);
  return (
    <html lang="es">
      <body>
        <AppRouterCacheProvider>
          <Providers
            initialTheme={initialTheme}
            loadingLabel={getDictionary("es").general.loading}
          >
            {children}
          </Providers>
        </AppRouterCacheProvider>
        <SiteAnalytics />
      </body>
    </html>
  );
}
