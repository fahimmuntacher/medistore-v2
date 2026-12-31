"use client";

import { Button } from "@medistore/ui/components/button";
import { Spinner } from "@medistore/ui/components/spinner";
import { Plus } from "lucide-react";
import { useCartActions } from "@/lib/cart";

/** One-tap add from a product card; the cart drawer opens to confirm. */
export function QuickAdd({ productId, name }: { productId: string; name: string }) {
  const { add, pending } = useCartActions();
  return (
    <Button
      size="sm"
      variant="secondary"
      className="w-full"
      disabled={pending}
      onClick={() => add(productId, 1)}
      aria-label={`Add ${name} to cart`}
    >
      {pending ? <Spinner /> : <Plus />} Add
    </Button>
  );
}
