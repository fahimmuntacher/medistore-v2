import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  // Guests sign in first; their cart is merged into their account on the way back.
  await requireRole("any", "/checkout");
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="mb-6 font-semibold text-3xl">Checkout</h1>
      <CheckoutForm />
    </div>
  );
}
