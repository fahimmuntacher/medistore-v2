import { Button } from "@medistore/ui/components/button";
import { Input } from "@medistore/ui/components/input";
import { BadgeCheck, LayoutGrid, ScanText, Search, ShieldCheck, Truck } from "lucide-react";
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

const RX_STEPS = [
  "Upload a photo and we read the medicines.",
  "Check the matches and order the ones you want.",
  "A pharmacist approves it and the pharmacy ships.",
];

const ALL_CATEGORIES = { id: "all", slug: null, icon: null, name: "All medicines" };

export default async function HomePage() {
  const { categories, latest, otc } = await loadHome();

  return (
    <>
      <section className="bg-brand text-brand-foreground">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 md:py-16 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16">
          <div>
            <h1 className="max-w-xl text-balance font-semibold text-4xl leading-[1.1] tracking-tight sm:text-5xl">
              Find your medicine by brand or generic name
            </h1>
            <p className="mt-4 max-w-prose text-brand-muted text-lg">
              Order from licensed pharmacies across Bangladesh and get it delivered.
            </p>
            <Form
              action="/shop"
              role="search"
              className="mt-8 flex max-w-2xl gap-1 rounded-lg bg-card p-1.5 text-foreground dark:ring-1 dark:ring-input focus-within:outline-2 focus-within:outline-sidebar-primary focus-within:outline-offset-2"
            >
              <div className="relative min-w-0 flex-1">
                <Search
                  className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-5 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  name="q"
                  type="search"
                  placeholder="Try Napa or paracetamol"
                  aria-label="Search medicines"
                  className="h-11 border-0 bg-transparent pl-11 text-base shadow-none focus-visible:ring-0 md:text-base dark:bg-transparent"
                />
              </div>
              <Button type="submit" size="lg" className="h-11 px-5 sm:px-7">
                Search
              </Button>
            </Form>
          </div>

          <div className="rounded-lg border border-brand-border p-5">
            <h2 className="font-semibold text-lg">Have a prescription? Scan it</h2>
            <ol className="mt-3 space-y-2.5 text-brand-muted">
              {RX_STEPS.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="w-3 shrink-0 font-semibold text-sidebar-primary tabular-nums">
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button
                asChild
                className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90"
              >
                <Link href="/account/prescriptions/scan">
                  <ScanText /> Scan prescription
                </Link>
              </Button>
              <Link
                href="/account/orders"
                className="font-medium underline-offset-4 hover:underline"
              >
                Track an order
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Why MediStore" className="border-b">
        <ul className="mx-auto grid max-w-7xl gap-4 px-4 py-5 sm:grid-cols-3">
          {TRUST.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="text-muted-foreground text-sm">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {categories.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 pt-12 pb-6">
          <h2 className="mb-5 font-semibold text-2xl tracking-tight">Shop by category</h2>
          {/* Each cell draws its right and bottom rule; the frame clips the outer ones. */}
          <div className="overflow-hidden rounded-lg border">
            <div className="-mr-px -mb-px grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              {[...categories, ALL_CATEGORIES].map((category) => (
                <Link
                  key={category.id}
                  href={category.slug ? `/shop?category=${category.slug}` : "/shop"}
                  className="focus-visible:-outline-offset-2 flex items-center gap-3 border-r border-b bg-card p-4 font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {category.slug ? (
                    <CategoryIcon name={category.icon} className="size-5 shrink-0 text-primary" />
                  ) : (
                    <LayoutGrid className="size-5 shrink-0 text-primary" aria-hidden />
                  )}
                  <span className="min-w-0 leading-snug">{category.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <ProductRail title="New arrivals" href="/shop?sort=newest" products={latest} />
      {otc.length > 0 ? (
        <ProductRail title="No prescription needed" href="/shop?rx=false" products={otc} />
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
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="font-semibold text-2xl tracking-tight">{title}</h2>
        <Button variant="link" asChild className="px-0">
          <Link href={href}>See all</Link>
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
