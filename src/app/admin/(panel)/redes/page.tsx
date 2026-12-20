import { getDictionary } from "@/dictionary/services/get-dictionary";
import { requireAdminUser } from "@/domains/admin/services/require_admin_user";
import { SocialPage } from "@/domains/admin/social/components/social_page";
import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminSocialRoutePage() {
  await requireAdminUser("/admin/redes");

  return <SocialPage copy={getDictionary("es").admin.social} />;
}
