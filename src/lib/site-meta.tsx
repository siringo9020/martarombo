import type { Metadata } from "next";
import { siteUrl } from "@/lib/site-data";

export function pageMetadata(title: string, description: string, path: string, noindex = false): Metadata {
  const url = `${siteUrl()}${path}`;
  return {
    title: { absolute: title }, description,
    alternates: { canonical: url },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: { title, description, url, siteName: "Martarombo", locale: "id_ID", type: "website", images: [{ url: `${siteUrl()}/social-card.png`, width: 1200, height: 630, alt: "Martarombo, ruang percakapan Batak" }] },
    twitter: { card: "summary_large_image", title, description, images: [`${siteUrl()}/social-card.png`] },
  };
}

export function jsonLd(data: Record<string, unknown>) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
