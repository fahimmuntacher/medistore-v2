"use client";

import { Input } from "@medistore/ui/components/input";
import { cn } from "@medistore/ui/lib/utils";
import { Search } from "lucide-react";
import Form from "next/form";
import { usePathname } from "next/navigation";

/** Product search in the header. The home page has its own, larger one. */
export function HeaderSearch({ className }: { className?: string }) {
  if (usePathname() === "/") return null;
  return (
    <Form action="/shop" className={cn("relative", className)} role="search">
      <Search
        className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-muted-foreground"
        aria-hidden
      />
      <Input
        name="q"
        type="search"
        placeholder="Search by brand or generic name"
        aria-label="Search products"
        className="pl-9"
      />
    </Form>
  );
}
