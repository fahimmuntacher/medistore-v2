"use client";

import { Button } from "@medistore/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@medistore/ui/components/empty";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@medistore/ui/components/sheet";
import { Skeleton } from "@medistore/ui/components/skeleton";
import { ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useCart, useCartDrawer } from "@/lib/cart";
import { CartLines, TotalsSummary } from "./cart-lines";

/** Header cart icon with a count; opens the cart drawer. */
export function CartButton() {
  const { open, setOpen } = useCartDrawer();
  const cart = useCart();
  const count = cart.data?.itemCount ?? 0;
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={count ? `Cart, ${count} items` : "Cart"}
        >
          <ShoppingCart />
          {count > 0 ? (
            <span className="-top-0.5 -right-0.5 absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-semibold text-[10px] text-primary-foreground tabular-nums">
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Your cart</SheetTitle>
          <SheetDescription>
            {count ? `${count} item${count === 1 ? "" : "s"}` : "Nothing here yet"}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4">
          {cart.isPending ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : cart.data && cart.data.items.length > 0 ? (
            <CartLines cart={cart.data} onNavigate={close} />
          ) : (
            <Empty className="h-full">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShoppingCart />
                </EmptyMedia>
                <EmptyTitle>Your cart is empty</EmptyTitle>
                <EmptyDescription>
                  Browse the shop to add medicines and essentials.
                </EmptyDescription>
              </EmptyHeader>
              <Button asChild variant="outline" onClick={close}>
                <Link href="/shop">Go to the shop</Link>
              </Button>
            </Empty>
          )}
        </div>

        {cart.data && cart.data.items.length > 0 ? (
          <SheetFooter className="border-t">
            <TotalsSummary
              totals={cart.data.totals}
              freeOverMinor={cart.data.shipping.freeOverMinor}
            />
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" asChild onClick={close}>
                <Link href="/cart">View cart</Link>
              </Button>
              {cart.data.canCheckout ? (
                <Button asChild onClick={close}>
                  <Link href="/checkout">Checkout</Link>
                </Button>
              ) : (
                <Button disabled>Checkout</Button>
              )}
            </div>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
