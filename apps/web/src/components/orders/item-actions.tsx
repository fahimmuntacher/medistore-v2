"use client";

import { Button } from "@medistore/ui/components/button";
import type { FulfillmentStatus } from "@medistore/validators";
import { PackageCheck, Truck, Wrench, X } from "lucide-react";

type Target = "processing" | "shipped" | "delivered" | "cancelled";

// Mirrors the item state machine in the API (apps/api/src/orders/order-state.ts).
const NEXT: Record<FulfillmentStatus, Target[]> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const LABEL: Record<Target, { text: string; icon: typeof Truck }> = {
  processing: { text: "Start processing", icon: Wrench },
  shipped: { text: "Mark shipped", icon: Truck },
  delivered: { text: "Mark delivered", icon: PackageCheck },
  cancelled: { text: "Cancel item", icon: X },
};

/** The next steps an item can take, as buttons. */
export function ItemActions({
  status,
  onMove,
  disabled,
}: {
  status: FulfillmentStatus;
  onMove: (to: Target) => void;
  disabled?: boolean;
}) {
  const next = NEXT[status];
  if (next.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {next.map((to) => {
        const { text, icon: Icon } = LABEL[to];
        return (
          <Button
            key={to}
            size="sm"
            variant={to === "cancelled" ? "ghost" : "outline"}
            className={to === "cancelled" ? "text-destructive hover:text-destructive" : undefined}
            disabled={disabled}
            onClick={() => onMove(to)}
          >
            <Icon /> {text}
          </Button>
        );
      })}
    </div>
  );
}
