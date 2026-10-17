import type { Metadata } from "next";
import { AddressBook } from "@/components/account/address-book";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Addresses" };

export default async function AddressesPage() {
  await requireRole("any", "/account/addresses");
  return <AddressBook />;
}
