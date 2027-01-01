import { Badge } from "@medistore/ui/components/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@medistore/ui/components/breadcrumb";
import { Separator } from "@medistore/ui/components/separator";
import { effectivePriceMinor, toMajor } from "@medistore/validators";
import { FileText, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/cart/add-to-cart";
import { Price } from "@/components/price";
import { ProductImage } from "@/components/product-image";
import { ProductReviews } from "@/components/reviews/product-reviews";
import { RatingBadge } from "@/components/reviews/stars";
import { getProduct } from "@/lib/catalog";

// ISR: no product pages at build time; each is rendered on first visit and
// regenerated at most every 5 minutes (or right away after a seller edit).
export const revalidate = 300;
export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: "Product not found" };
  const title = [product.name, product.strength].filter(Boolean).join(" ");
  const description = `${title} (${product.genericName}) by ${product.manufacturer}. Order online from verified pharmacies.`;
  const image = product.images[0]?.url;
  return {
    title,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: { title, description, type: "website", images: image ? [image] : undefined },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();

  const inStock = product.stock > 0;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: [product.name, product.strength].filter(Boolean).join(" "),
    description: product.description,
    image: product.images.map((image) => image.url),
    sku: product.id,
    brand: { "@type": "Brand", name: product.manufacturer },
    category: product.category.name,
    offers: {
      "@type": "Offer",
      priceCurrency: "BDT",
      price: toMajor(effectivePriceMinor(product)).toFixed(2),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: product.seller.shopName },
    },
    ...(product.rating.average !== null && product.rating.count > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.rating.average,
            reviewCount: product.rating.count,
          },
        }
      : {}),
  };

  const [cover, ...rest] = product.images;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD, with `<` escaped
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <Breadcrumb className="mb-6">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/shop">Shop</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href={`/shop?category=${product.category.slug}`}>{product.category.name}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{product.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="grid items-start gap-8 md:grid-cols-2 lg:gap-12">
        <div className="space-y-3">
          <ProductImage
            url={cover?.url}
            form={product.dosageForm}
            alt={cover?.alt ?? product.name}
            sizes="(min-width: 768px) 50vw, 100vw"
            preload
            className={cover ? "border" : "aspect-4/3"}
          />
          {rest.length > 0 ? (
            <div className="grid grid-cols-4 gap-3">
              {rest.map((image) => (
                <ProductImage
                  key={image.id}
                  url={image.url}
                  alt={image.alt ?? product.name}
                  sizes="12vw"
                  className="border"
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {product.requiresPrescription ? (
                <Badge variant="warning">
                  <FileText /> Prescription required
                </Badge>
              ) : (
                <Badge variant="outline">Over-the-counter</Badge>
              )}
              <Badge variant="outline" className="capitalize">
                {product.dosageForm}
              </Badge>
            </div>
            <h1 className="font-semibold text-3xl tracking-tight">
              {product.name}{" "}
              {product.strength ? (
                <span className="text-muted-foreground">{product.strength}</span>
              ) : null}
            </h1>
            <p className="text-lg text-muted-foreground">{product.genericName}</p>
            <p className="text-sm">
              by <span className="font-medium">{product.manufacturer}</span>
            </p>
            {product.rating.count > 0 ? (
              <a href="#reviews" className="inline-block hover:underline">
                <RatingBadge average={product.rating.average} count={product.rating.count} />
              </a>
            ) : null}
          </div>

          <Price
            priceMinor={product.priceMinor}
            salePriceMinor={product.salePriceMinor}
            className="text-2xl"
          />

          <p
            className={
              inStock ? "font-medium text-primary text-sm" : "font-medium text-destructive text-sm"
            }
          >
            {inStock ? `In stock (${product.stock} available)` : "Out of stock"}
          </p>

          <AddToCart
            productId={product.id}
            name={[product.name, product.strength].filter(Boolean).join(" ")}
            stock={product.stock}
          />

          <p className="flex items-center gap-2 text-muted-foreground text-sm">
            <Store className="size-4" aria-hidden /> Sold by {product.seller.shopName}
          </p>

          <Separator />

          <section className="space-y-3">
            <h2 className="font-medium text-lg">About this product</h2>
            <div className="space-y-3 whitespace-pre-line text-muted-foreground">
              {product.description}
            </div>
          </section>

          <p className="border-l-2 pl-3 text-muted-foreground text-sm">
            This information is not medical advice. Read the leaflet, and ask a pharmacist or doctor
            before use.
          </p>
        </div>
      </div>

      <section id="reviews" className="mt-12 scroll-mt-24 space-y-6 border-t pt-8">
        <h2 className="font-semibold text-xl">Customer reviews</h2>
        <ProductReviews slug={product.slug} />
      </section>
    </div>
  );
}
