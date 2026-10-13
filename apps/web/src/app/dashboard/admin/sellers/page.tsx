import type { Metadata } from "next";
import { SellerApplications } from "@/components/admin/seller-applications";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Seller applications" };

export default async function AdminSellersPage() {
  await requireRole(["admin"], "/dashboard/admin/sellers");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">Seller applications</h1>
        <p className="text-muted-foreground text-sm">
          Approving an application gives the applicant seller access right away.
        </p>
      </div>
      <SellerApplications />
    </div>
  );
}
