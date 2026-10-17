"use client";

import { Alert, AlertDescription } from "@medistore/ui/components/alert";
import { Button } from "@medistore/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@medistore/ui/components/empty";
import { Skeleton } from "@medistore/ui/components/skeleton";
import { ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import { CartLines, TotalsSummary } from "./cart-lines";

export function CartView() {
  const cart = useCart();

  if (cart.isPending) return <Skeleton className="h-64 w-full" />;
  if (cart.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{cart.error.message}</AlertDescription>
      </Alert>
    );
  }
  if (cart.data.items.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ShoppingCart />
          </EmptyMedia>
          <EmptyTitle>Your cart is empty</EmptyTitle>
          <EmptyDescription>Find what you need in the shop.</EmptyDescription>
        </EmptyHeader>
        <Button asChild>
          <Link href="/shop">Go to the shop</Link>
        </Button>
      </Empty>
    );
  }

  const { data } = cart;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
      <Card>
        <CardContent>
          <CartLines cart={data} />
        </CardContent>
      </Card>
      <Card className="lg:sticky lg:top-24">
        <CardHeader>
          <CardTitle>Order summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <TotalsSummary totals={data.totals} freeOverMinor={data.shipping.freeOverMinor} />
          {data.canCheckout ? (
            <Button asChild className="w-full" size="lg">
              <Link href="/checkout">Proceed to checkout</Link>
            </Button>
          ) : (
            <>
              <Button className="w-full" size="lg" disabled>
                Proceed to checkout
              </Button>
              <p className="text-destructive text-xs">Fix the items marked above to continue.</p>
            </>
          )}
          <p className="text-muted-foreground text-xs">Pay with cash when your order arrives.</p>
        </CardContent>
      </Card>
    </div>
  );
}
