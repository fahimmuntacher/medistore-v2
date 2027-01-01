import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/page-header";
import { ScanResult } from "@/components/scan/scan-result";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Your scanned prescription" };

export default async function ScanResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("any", `/account/prescriptions/scan/${id}`);
  const api = await userApi();
  const { data } = await api.GET("/api/v1/prescription-scans/{id}", { params: { path: { id } } });
  if (!data) notFound();
  return (
    <div className="space-y-6">
      <PageHeader title="Your scanned prescription" description={data.fileName} />
      <ScanResult initial={data} />
    </div>
  );
}
