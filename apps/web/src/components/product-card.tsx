import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import type { ProductSummary } from "@medistore/validators";
import Link from "next/link";
import { QuickAdd } from "./cart/quick-add";
import { Price } from "./price";
import { ProductImage } from "./product-image";
import { RatingBadge } from "./reviews/stars";

export function ProductCard({ product }: { product: ProductSummary }) {
  const outOfStock = product.stock <= 0;
  const href = `/products/${product.slug}`;
  const name = [product.name, product.strength].filter(Boolean).join(" ");
  return (
    <article className="flex flex-col overflow-hidden rounded-lg border bg-card transition-colors hover:border-primary/50">
      <Link href={href} className="relative block border-b" tabIndex={-1} aria-hidden>
        <ProductImage
          url={product.image?.url}
          alt={product.image?.alt ?? product.name}
          form={product.dosageForm}
          className="aspect-4/3 rounded-none"
        />
        {product.requiresPrescription ? (
          <Badge variant="outline" className="absolute top-2 left-2 bg-card">
            Rx
          </Badge>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="line-clamp-2 font-semibold leading-snug">
          <Link
            href={href}
            className="hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
          >
            {product.name}{" "}
            {product.strength ? (
              <span className="font-normal text-muted-foreground">{product.strength}</span>
            ) : null}
          </Link>
        </h3>
        <p className="line-clamp-1 text-sm">{product.genericName}</p>
        <p className="line-clamp-1 text-muted-foreground text-sm">{product.manufacturer}</p>
        <RatingBadge
          average={product.rating.average}
          count={product.rating.count}
          className="mt-1 text-xs"
        />
        <Price
          priceMinor={product.priceMinor}
          salePriceMinor={product.salePriceMinor}
          className="mt-auto pt-3 pb-3 text-lg leading-tight"
        />
        {outOfStock ? (
          <Button size="sm" variant="secondary" className="w-full" disabled>
            Out of stock
          </Button>
        ) : (
          <QuickAdd productId={product.id} name={name} />
        )}
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: ProductSummary[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
