import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { siteUrl } from "@/lib/site-data";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Martarombo Online", template: "%s | Martarombo" },
  description: "Ruang percakapan dan pengetahuan budaya Batak.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="id"><body><SiteHeader />{children}<SiteFooter /></body></html>;
}
