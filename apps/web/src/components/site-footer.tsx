import Link from "next/link";
import { getMenus, getSiteSettings } from "@/lib/site";
import { Logo } from "./logo";
import { MenuLinks } from "./menu-links";

const linkClass = "block text-brand-muted hover:text-brand-foreground";

export async function SiteFooter() {
  const [menus, settings] = await Promise.all([getMenus("footer"), getSiteSettings()]);

  return (
    <footer className="mt-16 bg-brand text-brand-foreground">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo inverted />
          <p className="text-brand-muted text-sm">
            {settings.tagline ??
              "Genuine medicines from verified pharmacies, delivered across Bangladesh."}
          </p>
          <address className="space-y-1 text-brand-muted text-sm not-italic">
            {settings.address ? <p>{settings.address}</p> : null}
            {settings.supportPhone ? (
              <p>
                <a href={`tel:${settings.supportPhone}`} className="hover:text-brand-foreground">
                  {settings.supportPhone}
                </a>
              </p>
            ) : null}
            {settings.supportEmail ? (
              <p>
                <a href={`mailto:${settings.supportEmail}`} className="hover:text-brand-foreground">
                  {settings.supportEmail}
                </a>
              </p>
            ) : null}
          </address>
        </div>
        {menus.length > 0 ? (
          menus.map((menu) => (
            <nav key={menu.id} className="space-y-2 text-sm" aria-label={menu.name}>
              <p className="font-medium">{menu.name}</p>
              <MenuLinks items={menu.items} className={linkClass} />
            </nav>
          ))
        ) : (
          <nav className="space-y-2 text-sm" aria-label="Shop">
            <p className="font-medium">Shop</p>
            <Link href="/shop" className={linkClass}>
              All products
            </Link>
          </nav>
        )}
      </div>
      <p className="border-brand-border border-t px-4 py-4 text-center text-brand-muted text-xs">
        Information on this site is not medical advice. Always consult a pharmacist or doctor.
      </p>
    </footer>
  );
}
