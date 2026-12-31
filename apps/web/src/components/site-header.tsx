import { buttonVariants } from "@medistore/ui/components/button";
import { Input } from "@medistore/ui/components/input";
import { cn } from "@medistore/ui/lib/utils";
import { FileUp, Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { getMenus } from "@/lib/site";
import { CartButton } from "./cart/cart-button";
import { Logo } from "./logo";
import { MenuLinks } from "./menu-links";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

export async function SiteHeader() {
  const items = (await getMenus("header")).flatMap((menu) => menu.items);
  const linkClass = buttonVariants({ variant: "ghost" });

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {items.length > 0 ? (
            <MenuLinks items={items} className={linkClass} />
          ) : (
            <Link href="/shop" className={linkClass}>
              Shop
            </Link>
          )}
        </nav>
        <Form action="/shop" className="relative ml-auto w-full max-w-md" role="search">
          <Search
            className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            name="q"
            type="search"
            placeholder="Search medicines, generics, brands…"
            aria-label="Search products"
            className="pl-9"
          />
        </Form>
        <Link
          href="/account/prescriptions"
          className={cn(buttonVariants({ variant: "outline" }), "hidden lg:inline-flex")}
        >
          <FileUp /> Upload prescription
        </Link>
        <ThemeToggle />
        <CartButton />
        <UserMenu />
      </div>
    </header>
  );
}
