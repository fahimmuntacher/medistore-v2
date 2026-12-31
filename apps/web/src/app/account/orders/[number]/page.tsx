import { Alert, AlertDescription, AlertTitle } from "@medistore/ui/components/alert";
import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelOrderButton } from "@/components/orders/cancel-order";
import { OrderDetail } from "@/components/orders/order-detail";
import { PrescriptionCard } from "@/components/orders/prescription-card";
import { ReviewDialog } from "@/components/reviews/review-dialog";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

type Props = {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ placed?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Order ${(await params).number}` };
}

export default async function OrderPage({ params, searchParams }: Props) {
  const { number } = await params;
  await requireRole("any", `/account/orders/${number}`);
  const api = await userApi();
  const { data: order, response } = await api.GET("/api/v1/orders/{number}", {
    params: { path: { number } },
  });
  if (response.status === 404) notFound();
  if (!order) throw new Error("Could not load the order");
  const placed = (await searchParams).placed === "1";

  return (
    <div className="space-y-6">
      {placed ? (
        <Alert>
          <CircleCheck />
          <AlertTitle>Thank you! Your order is placed.</AlertTitle>
          <AlertDescription>
            {order.status === "awaiting_rx"
              ? "Upload your prescription below. Once a pharmacist approves it, the pharmacies prepare your order. Pay in cash when it arrives."
              : "The pharmacies will prepare it now. Pay in cash when it arrives. You can follow its progress on this page."}
          </AlertDescription>
        </Alert>
      ) : (
        <Link
          href="/account/orders"
          className="text-muted-foreground text-sm hover:text-foreground"
        >
          ← All orders
        </Link>
      )}
      {order.needsPrescription ? <PrescriptionCard order={order} /> : null}
      <OrderDetail
        order={order}
        actions={order.canCancel ? <CancelOrderButton number={order.number} /> : null}
        itemActions={(item) => <ReviewDialog item={item} />}
      />
    </div>
  );
}
