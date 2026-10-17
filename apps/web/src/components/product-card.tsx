import { Badge } from "@medistore/ui/components/badge";
import type { ProductSummary } from "@medistore/validators";
import Link from "next/link";
import { Price } from "./price";
import { ProductImage } from "./product-image";
import { RatingBadge } from "./reviews/stars";

export function ProductCard({ product }: { product: ProductSummary }) {
  const outOfStock = product.stock <= 0;
  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex flex-col gap-3 rounded-lg border bg-card p-3 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
    >
      <div className="relative">
        <ProductImage url={product.image?.url} alt={product.image?.alt ?? product.name} />
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {product.requiresPrescription ? <Badge variant="secondary">Rx</Badge> : null}
          {outOfStock ? <Badge variant="outline">Out of stock</Badge> : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <h3 className="line-clamp-1 font-medium group-hover:text-primary">
          {product.name}{" "}
          {product.strength ? (
            <span className="text-muted-foreground">{product.strength}</span>
          ) : null}
        </h3>
        <p className="line-clamp-1 text-muted-foreground text-sm">{product.genericName}</p>
        <p className="line-clamp-1 text-muted-foreground text-xs">{product.manufacturer}</p>
        <RatingBadge
          average={product.rating.average}
          count={product.rating.count}
          className="text-xs"
        />
        <Price
          priceMinor={product.priceMinor}
          salePriceMinor={product.salePriceMinor}
          className="mt-auto pt-2"
        />
      </div>
    </Link>
  );
}

export function ProductGrid({ products }: { products: ProductSummary[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
