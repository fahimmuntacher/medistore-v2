import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminItemActions } from "@/components/admin/admin-item-actions";
import { CancelOrderButton } from "@/components/orders/cancel-order";
import { OrderDetail } from "@/components/orders/order-detail";
import { PrescriptionCard } from "@/components/orders/prescription-card";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

type Props = { params: Promise<{ number: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Order ${(await params).number}` };
}

export default async function AdminOrderPage({ params }: Props) {
  const { number } = await params;
  await requireRole(["admin"], `/dashboard/admin/orders/${number}`);
  const api = await userApi();
  const { data: order, response } = await api.GET("/api/v1/admin/orders/{number}", {
    params: { path: { number } },
  });
  if (response.status === 404) notFound();
  if (!order) throw new Error("Could not load the order");

  return (
    <div className="space-y-4">
      <Link
        href="/dashboard/admin/orders"
        className="text-muted-foreground text-sm hover:text-foreground"
      >
        ← All orders
      </Link>
      {order.needsPrescription ? <PrescriptionCard order={order} asStaff /> : null}
      <OrderDetail
        order={order}
        showCustomer
        actions={order.canCancel ? <CancelOrderButton number={order.number} asAdmin /> : null}
        itemActions={(item) => (
          <AdminItemActions
            itemId={item.id}
            status={item.fulfillmentStatus}
            disabled={order.status === "cancelled"}
          />
        )}
      />
    </div>
  );
}
