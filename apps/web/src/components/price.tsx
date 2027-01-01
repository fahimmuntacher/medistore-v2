import { cn } from "@medistore/ui/lib/utils";
import { formatMoney } from "@medistore/validators";

export function Price({
  priceMinor,
  salePriceMinor,
  className,
}: {
  priceMinor: number;
  salePriceMinor: number | null;
  className?: string;
}) {
  if (salePriceMinor === null) {
    return (
      <span className={cn("font-semibold tabular-nums", className)}>{formatMoney(priceMinor)}</span>
    );
  }
  const off = Math.round((1 - salePriceMinor / priceMinor) * 100);
  return (
    <span className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
      <span className="font-semibold">{formatMoney(salePriceMinor)}</span>
      <s className="text-muted-foreground text-sm">{formatMoney(priceMinor)}</s>
      <span className="font-medium text-primary text-xs">{off}% off</span>
    </span>
  );
}
