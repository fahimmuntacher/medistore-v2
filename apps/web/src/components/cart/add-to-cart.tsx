"use client";

import { Button } from "@medistore/ui/components/button";
import { Spinner } from "@medistore/ui/components/spinner";
import { MAX_LINE_QUANTITY } from "@medistore/validators";
import { ShoppingCart } from "lucide-react";
import { useState } from "react";
import { useCartActions } from "@/lib/cart";
import { QuantityStepper } from "./quantity-stepper";

export function AddToCart({
  productId,
  name,
  stock,
}: {
  productId: string;
  name: string;
  stock: number;
}) {
  const [quantity, setQuantity] = useState(1);
  const { add, pending } = useCartActions();

  if (stock <= 0) {
    return (
      <Button size="lg" disabled>
        Out of stock
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <QuantityStepper
        value={quantity}
        max={Math.min(stock, MAX_LINE_QUANTITY)}
        onChange={setQuantity}
        label={`quantity of ${name}`}
      />
      <Button size="lg" disabled={pending} onClick={() => add(productId, quantity)}>
        {pending ? <Spinner /> : <ShoppingCart />} Add to cart
      </Button>
    </div>
  );
}
