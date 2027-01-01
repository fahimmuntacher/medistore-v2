import { buttonVariants } from "@medistore/ui/components/button";
import { cn } from "@medistore/ui/lib/utils";
import { ScanText } from "lucide-react";
import Link from "next/link";
import { getMenus } from "@/lib/site";
import { CartButton } from "./cart/cart-button";
import { HeaderSearch } from "./header-search";
import { Logo } from "./logo";
import { MenuLinks } from "./menu-links";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

export async function SiteHeader() {
  const items = (await getMenus("header")).flatMap((menu) => menu.items);
  const linkClass = cn(buttonVariants({ variant: "ghost" }), "px-3");

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4">
        <Logo />
        <nav className="hidden items-center md:flex" aria-label="Main">
          {items.length > 0 ? (
            <MenuLinks items={items} className={linkClass} />
          ) : (
            <Link href="/shop" className={linkClass}>
              Shop
            </Link>
          )}
        </nav>
        <HeaderSearch className="hidden max-w-md flex-1 lg:block" />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link
            href="/account/prescriptions/scan"
            className={cn(buttonVariants({ variant: "outline" }), "hidden lg:inline-flex")}
          >
            <ScanText /> Scan prescription
          </Link>
          <ThemeToggle />
          <CartButton />
          <UserMenu />
        </div>
      </div>
      <HeaderSearch className="mx-4 mb-3 lg:hidden" />
    </header>
  );
}
