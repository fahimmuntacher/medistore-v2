"use client";

import { Button } from "@medistore/ui/components/button";
import { cn } from "@medistore/ui/lib/utils";
import { formatMoney, MAX_LINE_QUANTITY } from "@medistore/validators";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { ProductImage } from "@/components/product-image";
import { useCartActions } from "@/lib/cart";
import type { Cart, CartLine } from "@/lib/types";
import { QuantityStepper } from "./quantity-stepper";

const ISSUE_TEXT: Record<NonNullable<CartLine["issue"]>, (line: CartLine) => string> = {
  unavailable: () => "No longer available. Remove it to check out.",
  out_of_stock: () => "Out of stock. Remove it to check out.",
  insufficient_stock: (line) => `Only ${line.product.stock} left. Lower the quantity to check out.`,
};

export function CartLines({ cart, onNavigate }: { cart: Cart; onNavigate?: () => void }) {
  const { setQuantity, remove, pending } = useCartActions();

  return (
    <ul className="divide-y">
      {cart.items.map((line) => {
        const { product } = line;
        const name = [product.name, product.strength].filter(Boolean).join(" ");
        const max = Math.max(1, Math.min(MAX_LINE_QUANTITY, product.stock));
        return (
          <li key={product.id} className="flex gap-3 py-4">
            <ProductImage
              url={product.image?.url}
              alt=""
              form={product.dosageForm}
              sizes="64px"
              className="size-16 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <Link
                href={`/products/${product.slug}`}
                onClick={onNavigate}
                className="line-clamp-2 font-medium text-sm hover:text-primary"
              >
                {name}
              </Link>
              <p className="text-muted-foreground text-xs">
                {formatMoney(line.unitPriceMinor)} each
                {product.requiresPrescription ? " · Prescription required" : null}
              </p>
              {line.issue ? (
                <p className="text-destructive text-xs">{ISSUE_TEXT[line.issue](line)}</p>
              ) : null}
              <div className="flex items-center justify-between gap-2 pt-1">
                {line.issue === "unavailable" || line.issue === "out_of_stock" ? (
                  <span />
                ) : (
                  <QuantityStepper
                    value={line.quantity}
                    max={max}
                    disabled={pending}
                    label={`quantity of ${name}`}
                    onChange={(quantity) => setQuantity(product.id, quantity)}
                  />
                )}
                <div className="flex items-center gap-1">
                  <span
                    className={cn(
                      "font-medium text-sm tabular-nums",
                      line.issue && "text-muted-foreground line-through",
                    )}
                  >
                    {formatMoney(line.lineTotalMinor)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    disabled={pending}
                    onClick={() => remove(product.id)}
                    aria-label={`Remove ${name}`}
                  >
                    <Trash2 className="text-muted-foreground" />
                  </Button>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Subtotal, savings, delivery and total. Works for carts and orders. */
export function TotalsSummary({
  totals,
  freeOverMinor,
  className,
}: {
  totals: {
    subtotalMinor: number;
    discountMinor: number;
    shippingMinor: number;
    totalMinor: number;
  };
  /** Shows how much more is needed for free delivery. */
  freeOverMinor?: number | null;
  className?: string;
}) {
  const itemsMinor = totals.subtotalMinor - totals.discountMinor;
  const toFree =
    freeOverMinor != null && totals.shippingMinor > 0 ? freeOverMinor - itemsMinor : null;
  return (
    <dl className={cn("space-y-2 text-sm", className)}>
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd className="tabular-nums">{formatMoney(totals.subtotalMinor)}</dd>
      </div>
      {totals.discountMinor > 0 ? (
        <div className="flex justify-between text-primary">
          <dt>Discount</dt>
          <dd className="tabular-nums">−{formatMoney(totals.discountMinor)}</dd>
        </div>
      ) : null}
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Delivery</dt>
        <dd className="tabular-nums">
          {totals.shippingMinor === 0 ? "Free" : formatMoney(totals.shippingMinor)}
        </dd>
      </div>
      {toFree !== null && toFree > 0 ? (
        <p className="text-muted-foreground text-xs">
          Add {formatMoney(toFree)} more for free delivery.
        </p>
      ) : null}
      <div className="flex justify-between border-t pt-2 font-semibold text-base">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatMoney(totals.totalMinor)}</dd>
      </div>
    </dl>
  );
}
