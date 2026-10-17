"use client";

import { FULFILLMENT_STATUS_LABELS, type FulfillmentStatus } from "@medistore/validators";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ItemActions } from "@/components/orders/item-actions";
import { api, apiErrorMessage } from "@/lib/api";

/** Lets an admin move any seller's item, then refreshes the server-rendered order. */
export function AdminItemActions({
  itemId,
  status,
  disabled,
}: {
  itemId: string;
  status: FulfillmentStatus;
  disabled?: boolean;
}) {
  const router = useRouter();
  const move = useMutation({
    mutationFn: async (to: "processing" | "shipped" | "delivered" | "cancelled") => {
      const { data, error } = await api.PATCH("/api/v1/admin/order-items/{id}", {
        params: { path: { id: itemId } },
        body: { status: to },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not update the item"));
      return to;
    },
    onSuccess: (to) => {
      toast.success(`Item ${FULFILLMENT_STATUS_LABELS[to].toLowerCase()}`);
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <ItemActions
      status={status}
      disabled={disabled || move.isPending}
      onMove={(to) => move.mutate(to)}
    />
  );
}
