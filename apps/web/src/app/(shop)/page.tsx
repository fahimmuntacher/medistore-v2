import { Button } from "@medistore/ui/components/button";
import { Input } from "@medistore/ui/components/input";
import {
  ArrowRight,
  BadgeCheck,
  FileUp,
  PackageSearch,
  Search,
  ShieldCheck,
  Truck,
} from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { ProductGrid } from "@/components/product-card";
import { categoryTree, getCategories, listProducts } from "@/lib/catalog";

export const revalidate = 300;
export const dynamic = "force-dynamic";

async function loadHome() {
  // The home page must still render (and retry on the next revalidation) if the API is down.
  try {
    const [categories, latest, otc] = await Promise.all([
      getCategories(),
      listProducts({ sort: "newest", inStock: "true", limit: 8 }),
      listProducts({ sort: "price_asc", inStock: "true", rx: "false", limit: 4 }),
    ]);
    return { categories: categoryTree(categories), latest: latest.items, otc: otc.items };
  } catch {
    return { categories: [], latest: [], otc: [] };
  }
}

const TRUST = [
  { icon: BadgeCheck, title: "Verified pharmacies", text: "Every seller is licence-checked." },
  { icon: ShieldCheck, title: "Prescription safety", text: "A pharmacist checks every Rx order." },
  { icon: Truck, title: "Fast delivery", text: "Same-day delivery in Dhaka city." },
];

export default async function HomePage() {
  const { categories, latest, otc } = await loadHome();

  return (
    <>
      <section className="border-b bg-gradient-to-b from-primary/10 to-background">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 md:py-16 lg:grid-cols-[1fr_22rem]">
          <div className="space-y-6">
            <div className="space-y-3">
              <h1 className="font-semibold text-3xl tracking-tight sm:text-5xl">
                Find your medicine in seconds.
              </h1>
              <p className="max-w-prose text-lg text-muted-foreground">
                Search by brand or generic name across licensed pharmacies in Bangladesh, and get it
                delivered.
              </p>
            </div>
            <Form action="/shop" role="search" className="flex max-w-2xl gap-2">
              <div className="relative flex-1">
                <Search
                  className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-4 size-5 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  name="q"
                  type="search"
                  placeholder="Napa, paracetamol, omeprazole…"
                  aria-label="Search medicines"
                  className="h-12 rounded-xl bg-background pl-12 text-base"
                />
              </div>
              <Button type="submit" size="lg" className="h-12 rounded-xl px-6">
                Search
              </Button>
            </Form>
            {categories.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                <span className="py-1 text-muted-foreground text-sm">Popular:</span>
                {categories.slice(0, 6).map((category) => (
                  <Link
                    key={category.id}
                    href={`/shop?category=${category.slug}`}
                    className="rounded-full border bg-background px-3 py-1 text-sm transition-colors hover:border-primary hover:text-primary"
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <Link
              href="/account/prescriptions"
              className="group flex items-start gap-4 rounded-xl border bg-card p-5 transition-shadow hover:shadow-md"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <FileUp className="size-5" aria-hidden />
              </span>
              <span className="space-y-1">
                <span className="block font-medium group-hover:text-primary">
                  Upload a prescription
                </span>
                <span className="block text-muted-foreground text-sm">
                  Order Rx medicines, then upload the prescription for a pharmacist to approve.
                </span>
              </span>
            </Link>
            <Link
              href="/account/orders"
              className="group flex items-start gap-4 rounded-xl border bg-card p-5 transition-shadow hover:shadow-md"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <PackageSearch className="size-5" aria-hidden />
              </span>
              <span className="space-y-1">
                <span className="block font-medium group-hover:text-primary">Track an order</span>
                <span className="block text-muted-foreground text-sm">
                  See where your order is and order it again.
                </span>
              </span>
            </Link>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-8">
          <ul className="grid gap-3 text-sm sm:grid-cols-3">
            {TRUST.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-3 rounded-xl bg-background/60 p-3">
                <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {categories.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 py-10">
          <h2 className="mb-5 font-semibold text-2xl">Shop by category</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/shop?category=${category.slug}`}
                className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary hover:text-primary"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <CategoryIcon name={category.icon} className="size-5 text-primary" />
                </span>
                <span className="font-medium text-sm">{category.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <ProductRail title="New arrivals" href="/shop?sort=newest" products={latest} />
      {otc.length > 0 ? (
        <ProductRail
          title="Everyday essentials, no prescription needed"
          href="/shop?rx=false"
          products={otc}
        />
      ) : null}
    </>
  );
}

function ProductRail({
  title,
  href,
  products,
}: {
  title: string;
  href: string;
  products: Awaited<ReturnType<typeof listProducts>>["items"];
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 className="font-semibold text-2xl">{title}</h2>
        <Button variant="link" asChild>
          <Link href={href}>
            See all <ArrowRight />
          </Link>
        </Button>
      </div>
      {products.length > 0 ? (
        <ProductGrid products={products} />
      ) : (
        <p className="text-muted-foreground">
          The catalog is unavailable right now. Please try again shortly.
        </p>
      )}
    </section>
  );
}
