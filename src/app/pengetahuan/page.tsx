import Link from "next/link";
import ContentFilter from "@/components/content-filter";
import { Breadcrumbs } from "@/components/site-shell";
import { categoryForTopic, knowledgeCategories } from "@/lib/content-categories";
import { getSiteData, knowledgeSlug } from "@/lib/site-data";
import { pageMetadata } from "@/lib/site-meta";

export const instant = false;
export const metadata = pageMetadata("Pengetahuan Batak", "Baca materi marga, tarombo, partuturan, Dalihan Na Tolu, adat, ulos, dan enam puak Batak yang tersedia di Knowledge Base Martarombo.", "/pengetahuan");
export default async function KnowledgeIndex() {
  const data = await getSiteData();
  return <main className="page-shell"><Breadcrumbs items={[{ label: "Pengetahuan" }]} /><header className="page-hero"><span className="eyebrow">WAWASAN BATAK</span><h1>Pengetahuan Batak</h1><p>Jelajahi materi yang benar-benar tersedia dalam Knowledge Base. Cerita tarombo dapat memiliki lebih dari satu versi.</p></header><section aria-labelledby="category-title"><h2 id="category-title" className="subheading">Jelajahi kategori</h2><div className="category-grid">{knowledgeCategories.map((category) => <div className="category-card" key={category.value}><span>â—‡</span><strong>{category.label}</strong><small>{data.knowledge.filter((entry) => categoryForTopic(entry.topic, entry.title) === category.value).length} materi</small></div>)}</div></section><ContentFilter items={data.knowledge.map((entry) => ({ id: entry.id, title: entry.title || "Materi pengetahuan", description: entry.content, category: categoryForTopic(entry.topic, entry.title), href: `/pengetahuan/${knowledgeSlug(entry)}`, meta: entry.source_title ? `Sumber: ${entry.source_title}` : undefined }))} categories={[...knowledgeCategories]} searchLabel="Cari pengetahuan, marga, atau topik..." emptyText="Belum ada materi untuk pencarian atau kategori ini. Pengetahuan terus dikembangkan." /><div className="notice index-note">Materi ini adalah sumber wawasan, bukan pengesahan silsilah pribadi. <Link href="/pedoman-komunitas">Baca pedoman komunitas â†’</Link></div></main>;
}
