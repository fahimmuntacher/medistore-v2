import { Button } from "@medistore/ui/components/button";
import { Input } from "@medistore/ui/components/input";
import { Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          <Button variant="ghost" asChild>
            <Link href="/shop">Shop</Link>
          </Button>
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
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
