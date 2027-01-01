import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@medistore/ui/components/table";
import { cn } from "@medistore/ui/lib/utils";
import {
  formatMoney,
  LOW_STOCK_THRESHOLD,
  ORDER_STATUS_LABELS,
  type OrderStatus,
  OVERVIEW_RANGES,
} from "@medistore/validators";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

export function RangeTabs({ days, basePath }: { days: number; basePath: string }) {
  return (
    <nav className="inline-flex rounded-md border bg-muted p-1" aria-label="Date range">
      {OVERVIEW_RANGES.map((range) => (
        <Link
          key={range}
          href={`${basePath}?days=${range}`}
          aria-current={range === days ? "page" : undefined}
          className={cn(
            "rounded px-3 py-1 font-medium text-sm transition-colors",
            range === days
              ? "bg-background shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {range} days
        </Link>
      ))}
    </nav>
  );
}

export function StatTile({
  label,
  value,
  hint,
  href,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  icon?: LucideIcon;
  /** "attention" marks a number that waits on someone (pending reviews, open applications). */
  tone?: "default" | "attention";
}) {
  const body = (
    <Card
      className={cn(
        "h-full gap-1 py-4",
        href && "transition-colors hover:border-primary",
        tone === "attention" && "border-amber-500/40",
      )}
    >
      <CardContent className="flex items-start justify-between gap-3 px-4">
        <div className="min-w-0 space-y-1">
          <p className="text-muted-foreground text-sm">{label}</p>
          <p className="font-semibold text-2xl tabular-nums">{value}</p>
          {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
        </div>
        {Icon ? (
          <Icon
            className={cn(
              "mt-0.5 size-4 shrink-0",
              tone === "attention" ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground",
            )}
            aria-hidden
          />
        ) : null}
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
      {body}
    </Link>
  ) : (
    body
  );
}

/**
 * Order counts by status in pipeline order, each one a link to that filtered list.
 * Statuses with no orders still show, so the row keeps its shape.
 */
export function StatusPipeline({
  counts,
  href,
}: {
  counts: { status: OrderStatus; count: number }[];
  href: (status: OrderStatus) => string;
}) {
  const byStatus = new Map(counts.map((row) => [row.status, row.count]));
  return (
    <nav
      aria-label="Orders by status"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 lg:grid-cols-6"
    >
      {PIPELINE.map((status) => {
        const count = byStatus.get(status) ?? 0;
        return (
          <Link
            key={status}
            href={href(status)}
            className={cn(
              "bg-card px-4 py-3 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2",
              status === "awaiting_rx" && count > 0 && "text-amber-700 dark:text-amber-300",
            )}
          >
            <span className="block font-semibold text-lg tabular-nums">{count}</span>
            <span className="block truncate text-muted-foreground text-xs">
              {ORDER_STATUS_LABELS[status]}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

const PIPELINE: OrderStatus[] = [
  "awaiting_rx",
  "placed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

export function TopProductsCard({
  products,
}: {
  products: {
    productId: string | null;
    name: string;
    slug: string;
    quantity: number;
    salesMinor: number;
  }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Top products</CardTitle>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <p className="text-muted-foreground text-sm">No sales in this period.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Units</TableHead>
                <TableHead className="text-right">Sales</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => (
                <TableRow key={`${product.productId}-${product.slug}`}>
                  <TableCell className="max-w-56 truncate">
                    {product.productId ? (
                      <Link href={`/products/${product.slug}`} className="hover:text-primary">
                        {product.name}
                      </Link>
                    ) : (
                      product.name
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{product.quantity}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(product.salesMinor)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function LowStockCard({
  products,
  showShop,
  editHref,
}: {
  products: { id: string; name: string; slug: string; stock: number; shopName: string }[];
  showShop: boolean;
  /** Where each row links; defaults to the public product page. */
  editHref?: (id: string) => string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Low stock</CardTitle>
        <p className="text-muted-foreground text-sm">
          Listed products with {LOW_STOCK_THRESHOLD} or fewer units left.
        </p>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <p className="text-muted-foreground text-sm">Everything is well stocked.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                {showShop ? <TableHead>Pharmacy</TableHead> : null}
                <TableHead className="text-right">Stock</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="max-w-56 truncate">
                    <Link
                      href={editHref ? editHref(product.id) : `/products/${product.slug}`}
                      className="hover:text-primary"
                    >
                      {product.name}
                    </Link>
                  </TableCell>
                  {showShop ? (
                    <TableCell className="text-muted-foreground">{product.shopName}</TableCell>
                  ) : null}
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      product.stock === 0 && "font-medium text-destructive",
                    )}
                  >
                    {product.stock === 0 ? "Out" : product.stock}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function parseDays(value: string | undefined): number {
  const days = Number(value);
  return (OVERVIEW_RANGES as readonly number[]).includes(days) ? days : 30;
}
