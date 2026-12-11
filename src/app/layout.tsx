import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { siteUrl } from "@/lib/site-data";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Martarombo Online", template: "%s | Martarombo" },
  description: "Tempat sesama orang Batak saling menyapa, berbagi cerita marga dan tarombo, serta mengenal adat bersama.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="id"><body><SiteHeader />{children}<SiteFooter /></body></html>;
}
