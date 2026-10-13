import { cn } from "@medistore/ui/lib/utils";
import { Pill } from "lucide-react";
import Link from "next/link";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2 font-semibold text-lg", className)}>
      <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Pill className="size-4" aria-hidden />
      </span>
      MediStore
    </Link>
  );
}
