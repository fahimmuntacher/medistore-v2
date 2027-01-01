import { Button } from "@medistore/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@medistore/ui/components/empty";
import { FileCheck, ScanText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { PrescriptionCard } from "@/components/orders/prescription-card";
import { RecentScans } from "@/components/scan/recent-scans";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Prescriptions" };

/** Every order waiting on a prescription, each with its own upload. */
export default async function AccountPrescriptionsPage() {
  await requireRole("any", "/account/prescriptions");
  const api = await userApi();
  const [{ data: list }, { data: scans }] = await Promise.all([
    api.GET("/api/v1/orders", { params: { query: { status: "awaiting_rx", limit: 20 } } }),
    api.GET("/api/v1/prescription-scans"),
  ]);
  const orders = await Promise.all(
    (list?.items ?? []).map(
      async (summary) =>
        (
          await api.GET("/api/v1/orders/{number}", {
            params: { path: { number: summary.number } },
          })
        ).data,
    ),
  );
  const waiting = orders.filter((order) => order !== undefined);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prescriptions"
        description="Orders with prescription medicines wait here until a pharmacist approves your prescription."
        actions={
          <Button asChild>
            <Link href="/account/prescriptions/scan">
              <ScanText /> Scan prescription
            </Link>
          </Button>
        }
      />
      {waiting.length === 0 ? (
        <Empty className="border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileCheck />
            </EmptyMedia>
            <EmptyTitle>Nothing needs a prescription</EmptyTitle>
            <EmptyDescription>
              Scan a prescription to find its medicines, or order a medicine marked Rx and upload
              the prescription here.
            </EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" asChild>
            <Link href="/shop?rx=true">Browse prescription medicines</Link>
          </Button>
        </Empty>
      ) : (
        <div className="space-y-4">
          {waiting.map((order) => (
            <div key={order.id} className="space-y-2">
              <p className="text-sm">
                Order{" "}
                <Link
                  href={`/account/orders/${order.number}`}
                  className="font-medium font-mono hover:text-primary"
                >
                  {order.number}
                </Link>
                <span className="text-muted-foreground">
                  {" "}
                  ·{" "}
                  {order.items
                    .filter((item) => item.requiresPrescription)
                    .map((item) => item.productName)
                    .join(", ")}
                </span>
              </p>
              <PrescriptionCard order={order} />
            </div>
          ))}
        </div>
      )}
      <RecentScans scans={scans?.items ?? []} />
    </div>
  );
}
