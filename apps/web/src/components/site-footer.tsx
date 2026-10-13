import Link from "next/link";
import { Logo } from "./logo";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-muted/40">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div className="space-y-3">
          <Logo />
          <p className="text-muted-foreground text-sm">
            Genuine medicines from verified pharmacies, delivered across Bangladesh.
          </p>
        </div>
        <nav className="space-y-2 text-sm" aria-label="Shop">
          <p className="font-medium">Shop</p>
          <Link href="/shop" className="block text-muted-foreground hover:text-foreground">
            All products
          </Link>
          <Link href="/shop?rx=false" className="block text-muted-foreground hover:text-foreground">
            Over-the-counter
          </Link>
        </nav>
        <nav className="space-y-2 text-sm" aria-label="Sell">
          <p className="font-medium">Pharmacies</p>
          <Link href="/account" className="block text-muted-foreground hover:text-foreground">
            Sell on MediStore
          </Link>
        </nav>
      </div>
      <p className="border-t py-4 text-center text-muted-foreground text-xs">
        Information on this site is not medical advice. Always consult a pharmacist or doctor.
      </p>
    </footer>
  );
}
