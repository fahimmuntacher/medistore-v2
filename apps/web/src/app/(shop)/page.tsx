import { Button } from "@medistore/ui/components/button";
import { ArrowRight, BadgeCheck, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { ProductGrid } from "@/components/product-card";
import { categoryTree, getCategories, listProducts } from "@/lib/catalog";

export const revalidate = 300;
export const dynamic = "force-dynamic";

async function loadHome() {
  // The home page must still render (and retry on the next revalidation) if the API is down.
  try {
    const [categories, latest] = await Promise.all([
      getCategories(),
      listProducts({ sort: "newest", inStock: "true", limit: 8 }),
    ]);
    return { categories: categoryTree(categories), latest: latest.items };
  } catch {
    return { categories: [], latest: [] };
  }
}

export default async function HomePage() {
  const { categories, latest } = await loadHome();

  return (
    <>
      <section className="border-b bg-gradient-to-b from-primary/10 to-background">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 md:grid-cols-2 md:py-24">
          <div className="space-y-6">
            <h1 className="font-semibold text-4xl tracking-tight sm:text-5xl">
              Genuine medicines, delivered to your door.
            </h1>
            <p className="max-w-prose text-lg text-muted-foreground">
              Order from licensed pharmacies across Bangladesh. Prescription medicines are checked
              by a pharmacist before they ship.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" asChild>
                <Link href="/shop">
                  Browse medicines <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/shop?rx=false">Over-the-counter</Link>
              </Button>
            </div>
          </div>
          <ul className="grid content-center gap-4 text-sm">
            {[
              {
                icon: BadgeCheck,
                title: "Verified pharmacies",
                text: "Every seller is licence-checked.",
              },
              {
                icon: ShieldCheck,
                title: "Prescription safety",
                text: "Rx items are reviewed by a pharmacist.",
              },
              { icon: Truck, title: "Fast delivery", text: "Same-day delivery in Dhaka city." },
            ].map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3 rounded-lg border bg-card p-4">
                <Icon className="mt-0.5 size-5 text-primary" aria-hidden />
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
        <section className="mx-auto max-w-7xl px-4 py-12">
          <h2 className="mb-6 font-semibold text-2xl">Shop by category</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/shop?category=${category.slug}`}
                className="flex items-center gap-3 rounded-lg border bg-card p-4 transition-colors hover:border-primary hover:text-primary"
              >
                <CategoryIcon name={category.icon} className="size-5 shrink-0 text-primary" />
                <span className="font-medium text-sm">{category.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className="font-semibold text-2xl">New arrivals</h2>
          <Button variant="link" asChild>
            <Link href="/shop?sort=newest">
              See all <ArrowRight />
            </Link>
          </Button>
        </div>
        {latest.length > 0 ? (
          <ProductGrid products={latest} />
        ) : (
          <p className="text-muted-foreground">
            The catalog is unavailable right now. Please try again shortly.
          </p>
        )}
      </section>
    </>
  );
}
