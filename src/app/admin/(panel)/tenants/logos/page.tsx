import type { Metadata } from "next";
import { BulkLogoUploader } from "@/components/admin/tenants/bulk-logo-uploader";
import { PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";

export const metadata: Metadata = { title: "Import logos" };

export default async function BulkLogosPage() {
  await requirePagePermission("logo:upload");

  return (
    <>
      <PageHeader
        back={{ href: "/admin/tenants", label: "Tenants" }}
        title="Import logos"
        description="Upload many logos at once. Files are matched to tenants by name and replace the current logo."
      />
      <BulkLogoUploader />
    </>
  );
}
