import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { ScanUpload } from "@/components/scan/scan-upload";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Scan a prescription" };

export default async function ScanPage() {
  await requireRole("any", "/account/prescriptions/scan");
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Scan a prescription"
        description="We read the medicines from your photo and find them in the shop. You choose what to order."
      />
      <ScanUpload />
    </div>
  );
}
