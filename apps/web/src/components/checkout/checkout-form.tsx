"use client";

import { Alert, AlertDescription } from "@medistore/ui/components/alert";
import { Button } from "@medistore/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import { Checkbox } from "@medistore/ui/components/checkbox";
import { Label } from "@medistore/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@medistore/ui/components/radio-group";
import { Skeleton } from "@medistore/ui/components/skeleton";
import { Spinner } from "@medistore/ui/components/spinner";
import { Textarea } from "@medistore/ui/components/textarea";
import { formatMoney } from "@medistore/validators";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Banknote, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { AddressDialog, useAddresses } from "@/components/account/address-book";
import { TotalsSummary } from "@/components/cart/cart-lines";
import { api, apiErrorMessage } from "@/lib/api";
import { useCart, useResetCart } from "@/lib/cart";
import { formatAddress } from "@/lib/format";

export function CheckoutForm() {
  const router = useRouter();
  const noteId = useId();
  const scanFieldId = useId();
  const cart = useCart();
  const addresses = useAddresses();
  const resetCart = useResetCart();
  const [chosen, setChosen] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [sendScan, setSendScan] = useState(true);

  const needsPrescription =
    cart.data?.items.some((line) => line.product.requiresPrescription) ?? false;
  const scans = useQuery({
    queryKey: ["prescription-scans"],
    queryFn: async () => (await api.GET("/api/v1/prescription-scans")).data?.items ?? [],
    enabled: needsPrescription,
    // A scan is used up by an order, so never offer one from an earlier checkout.
    gcTime: 0,
  });
  // The newest scan, if it was read and hasn't gone out with another order.
  const newest = scans.data?.[0];
  const scan =
    needsPrescription && newest?.status === "ready" && !newest.orderNumber ? newest : null;

  const fallback = addresses.data?.find((a) => a.isDefault)?.id ?? addresses.data?.[0]?.id;
  const addressId = chosen ?? fallback ?? null;

  const place = useMutation({
    mutationFn: async () => {
      if (!addressId) throw new Error("Choose a delivery address");
      const { data, error } = await api.POST("/api/v1/orders", {
        body: {
          addressId,
          paymentMethod: "cod",
          note: note.trim() || undefined,
          scanId: scan && sendScan ? scan.id : undefined,
        },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not place your order"));
      return data;
    },
    onSuccess: async (order) => {
      await resetCart();
      router.push(`/account/orders/${order.number}?placed=1`);
    },
    onError: async (error) => {
      toast.error(error.message);
      // Stock or prices may have changed; show the cart as it is now.
      await resetCart();
    },
  });

  if (cart.isPending || addresses.isPending) return <Skeleton className="h-80 w-full" />;
  if (cart.isError || addresses.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{(cart.error ?? addresses.error)?.message}</AlertDescription>
      </Alert>
    );
  }
  if (cart.data.items.length === 0 && !place.isPending && !place.isSuccess) {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground">Your cart is empty.</p>
        <Button asChild>
          <Link href="/shop">Go to the shop</Link>
        </Button>
      </div>
    );
  }

  const { data } = cart;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Delivery address</CardTitle>
            <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
              <Plus /> New address
            </Button>
          </CardHeader>
          <CardContent>
            {addresses.data.length === 0 ? (
              <p className="text-muted-foreground text-sm">Add the address we should deliver to.</p>
            ) : (
              <RadioGroup
                value={addressId ?? undefined}
                onValueChange={setChosen}
                aria-label="Delivery address"
                className="gap-3"
              >
                {addresses.data.map((address) => (
                  <Label
                    key={address.id}
                    htmlFor={`address-${address.id}`}
                    className="flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
                  >
                    <RadioGroupItem
                      id={`address-${address.id}`}
                      value={address.id}
                      className="mt-0.5"
                    />
                    <span className="space-y-0.5 text-sm">
                      <span className="block font-medium">
                        {address.recipient}
                        {address.label ? (
                          <span className="text-muted-foreground"> · {address.label}</span>
                        ) : null}
                      </span>
                      <span className="block text-muted-foreground">{formatAddress(address)}</span>
                      <span className="block text-muted-foreground">{address.phone}</span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 rounded-md border border-primary bg-primary/5 p-3 text-sm">
              <Banknote className="size-5 text-primary" aria-hidden />
              <div>
                <p className="font-medium">Cash on delivery</p>
                <p className="text-muted-foreground">
                  Pay {formatMoney(data.totals.totalMinor)} when your order arrives.
                </p>
              </div>
            </div>
            {scan ? (
              <div className="mt-3 flex items-start gap-3 rounded-md border p-3 text-sm">
                <Checkbox
                  id={scanFieldId}
                  className="mt-0.5"
                  checked={sendScan}
                  onCheckedChange={(checked) => setSendScan(checked === true)}
                />
                <div>
                  <Label htmlFor={scanFieldId}>
                    Send my scanned prescription to the pharmacist
                  </Label>
                  <a
                    href={`/api/v1/prescription-scans/${scan.id}/file`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block break-all text-primary hover:underline"
                  >
                    {scan.fileName}
                  </a>
                </div>
              </div>
            ) : null}
            {needsPrescription && !(scan && sendScan) ? (
              <p className="mt-3 text-muted-foreground text-sm">
                Your cart has prescription items. After you place the order, upload your
                prescription on the order page. A pharmacist checks it before the order is prepared.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <label htmlFor={noteId}>Note for delivery (optional)</label>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              id={noteId}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Call before arriving"
            />
          </CardContent>
        </Card>
      </div>

      <Card className="lg:sticky lg:top-24">
        <CardHeader>
          <CardTitle>Your order</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-2 text-sm">
            {data.items.map((line) => (
              <li key={line.product.id} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">
                  {line.quantity} × {line.product.name} {line.product.strength}
                </span>
                <span className="tabular-nums">{formatMoney(line.lineTotalMinor)}</span>
              </li>
            ))}
          </ul>
          <TotalsSummary totals={data.totals} freeOverMinor={data.shipping.freeOverMinor} />
          {data.canCheckout ? null : (
            <p className="text-destructive text-sm">
              Some items can't be ordered as they are.{" "}
              <Link href="/cart" className="underline">
                Review your cart
              </Link>
              .
            </p>
          )}
          <Button
            className="w-full"
            size="lg"
            disabled={
              !data.canCheckout ||
              !addressId ||
              place.isPending ||
              place.isSuccess ||
              (needsPrescription && scans.isPending)
            }
            onClick={() => place.mutate()}
          >
            {place.isPending || place.isSuccess ? <Spinner /> : null} Place order
          </Button>
        </CardContent>
      </Card>

      <AddressDialog open={adding} onOpenChange={setAdding} onSaved={(a) => setChosen(a.id)} />
    </div>
  );
}
