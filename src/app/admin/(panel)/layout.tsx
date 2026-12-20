import { getDictionary } from "@/dictionary/services/get-dictionary";
import { AdminShell } from "@/domains/admin/components/admin_shell";
import { adminNavigationDictionary } from "@/domains/admin/services/admin_route_metadata";
import { requireAdminUser } from "@/domains/admin/services/require_admin_user";
import { NO_INDEX } from "@/domains/storefront/services/seo_rules";
import { PANEL_MANIFEST_PATH } from "@/domains/storefront/services/web_app_manifest";
import type { Metadata } from "next";

// Installing the site from an admin page yields the panel app, not the store.
export const metadata: Metadata = {
  robots: NO_INDEX,
  manifest: PANEL_MANIFEST_PATH,
  appleWebApp: {
    capable: true,
    title: getDictionary("es").admin.install.shortName,
  },
};

export default async function AdminPanelLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const dictionary = getDictionary("es");
  const currentUser = await requireAdminUser();

  return (
    <AdminShell
      dictionary={adminNavigationDictionary(dictionary)}
      currentUser={currentUser}
    >
      {children}
    </AdminShell>
  );
}
