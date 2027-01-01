import { BadgeCheck, ShieldCheck, Truck } from "lucide-react";
import { Logo } from "@/components/logo";

const POINTS = [
  { icon: BadgeCheck, text: "We check every pharmacy’s licence before it can sell." },
  { icon: ShieldCheck, text: "A pharmacist reviews each prescription order." },
  { icon: Truck, text: "Same-day delivery in Dhaka city." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <aside className="hidden flex-col justify-between bg-brand p-10 text-brand-foreground lg:flex">
        <Logo inverted />
        <div className="max-w-sm space-y-8">
          <p className="text-balance font-semibold text-3xl leading-tight tracking-tight">
            Genuine medicines from licensed pharmacies.
          </p>
          <ul className="space-y-4 text-brand-muted">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-3">
                <Icon className="mt-0.5 size-5 shrink-0 text-sidebar-primary" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-brand-muted text-sm">Always consult a pharmacist or doctor.</p>
      </aside>
      <main className="flex flex-col items-center justify-center gap-8 px-4 py-12">
        <Logo className="lg:hidden" />
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
