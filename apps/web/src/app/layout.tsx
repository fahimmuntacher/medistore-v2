import type { Metadata } from "next";
import { Anek_Bangla } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

// Its Bengali subset carries the taka sign (৳), so prices are set in one typeface.
const anek = Anek_Bangla({ subsets: ["latin", "bengali"], variable: "--font-anek" });

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.WEB_URL ?? "http://localhost:3100"),
  title: { default: "MediStore — Genuine medicines, delivered", template: "%s · MediStore" },
  description: "Order genuine medicines online from verified pharmacies.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={anek.variable} suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
