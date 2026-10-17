import { AccountNav } from "@/components/account/account-nav";

// Each page checks the session itself, so it can send visitors back to the right place.
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <h1 className="font-semibold text-3xl">My account</h1>
      <AccountNav />
      {children}
    </div>
  );
}
