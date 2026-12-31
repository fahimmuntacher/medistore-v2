import type { Metadata } from "next";
import { PrescriptionQueue } from "@/components/pharmacist/prescription-queue";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Prescriptions" };

export default async function PrescriptionsPage() {
  const user = await requireRole(["pharmacist", "admin"], "/dashboard/prescriptions");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">Prescriptions</h1>
        <p className="text-muted-foreground text-sm">
          Orders with prescription items wait here. Approving one sends the order to the sellers;
          rejecting one asks the customer for a new upload.
        </p>
      </div>
      <PrescriptionQueue canOpenOrders={user.role === "admin"} />
    </div>
  );
}
