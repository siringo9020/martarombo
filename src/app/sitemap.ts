import type { MetadataRoute } from "next";
import { getSiteData, knowledgeSlug, margaSlug, puakSlug, siteUrl } from "@/lib/site-data";
import { staticPages } from "@/lib/static-pages";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const data = await getSiteData();
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    ...Object.keys(staticPages).map((slug) => ({ url: `${base}/${slug}`, changeFrequency: "monthly" as const, priority: 0.5 })),
    { url: `${base}/pengetahuan`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/marga-tarombo`, changeFrequency: "weekly", priority: 0.8 },
    ...data.puak.map((group) => ({ url: `${base}/puak/${puakSlug(group)}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...data.knowledge.filter((entry) => entry.content.length >= 150).map((entry) => ({ url: `${base}/pengetahuan/${knowledgeSlug(entry)}`, lastModified: new Date(entry.updated_at), changeFrequency: "monthly" as const, priority: 0.6 })),
    ...data.marga.filter((clan) => data.knowledge.some((entry) => entry.subject_clan_id === clan.id)).map((clan) => ({ url: `${base}/marga-tarombo/${margaSlug(clan, data.marga, data.puak)}`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
