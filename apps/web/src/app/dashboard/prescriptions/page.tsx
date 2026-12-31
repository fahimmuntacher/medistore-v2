import { CircleCheck, CircleX, FileClock } from "lucide-react";
import type { Metadata } from "next";
import { StatTile } from "@/components/dashboard/overview-parts";
import { PageHeader } from "@/components/dashboard/page-header";
import { PrescriptionQueue } from "@/components/pharmacist/prescription-queue";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Prescriptions" };

export default async function PrescriptionsPage() {
  const user = await requireRole(["pharmacist", "admin"], "/dashboard/prescriptions");
  const api = await userApi();
  const count = async (status: "pending" | "approved" | "rejected") =>
    (await api.GET("/api/v1/prescriptions", { params: { query: { status, limit: 1 } } })).data
      ?.total ?? 0;
  const [pending, approved, rejected] = await Promise.all([
    count("pending"),
    count("approved"),
    count("rejected"),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prescriptions"
        description="Approving a prescription sends the order to the sellers. Rejecting one asks the customer for a new upload."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile
          label="To review"
          value={pending.toLocaleString("en")}
          hint="Oldest first below"
          icon={FileClock}
          tone={pending > 0 ? "attention" : "default"}
        />
        <StatTile label="Approved" value={approved.toLocaleString("en")} icon={CircleCheck} />
        <StatTile label="Rejected" value={rejected.toLocaleString("en")} icon={CircleX} />
      </div>
      <PrescriptionQueue canOpenOrders={user.role === "admin"} />
    </div>
  );
}
