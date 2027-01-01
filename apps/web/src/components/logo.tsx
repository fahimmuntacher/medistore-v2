import { cn } from "@medistore/ui/lib/utils";
import { Pill } from "lucide-react";
import Link from "next/link";

/** `inverted` is for the deep green surfaces (footer, sidebar, sign-in panel). */
export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        "flex items-center gap-2 font-semibold text-xl tracking-tight",
        inverted && "text-brand-foreground",
        className,
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-md",
          inverted
            ? "bg-sidebar-primary text-sidebar-primary-foreground"
            : "bg-primary text-primary-foreground",
        )}
      >
        <Pill className="size-4" aria-hidden />
      </span>
      MediStore
    </Link>
  );
}
