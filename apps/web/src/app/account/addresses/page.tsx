import type { Metadata } from "next";
import { AddressBook } from "@/components/account/address-book";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Addresses" };

export default async function AddressesPage() {
  await requireRole("any", "/account/addresses");
  return (
    <div className="space-y-6">
      <PageHeader title="Addresses" description="Where we deliver your orders." />
      <AddressBook />
    </div>
  );
}
