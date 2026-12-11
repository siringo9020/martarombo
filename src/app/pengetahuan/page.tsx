import Link from "next/link";
import ContentFilter from "@/components/content-filter";
import { Breadcrumbs } from "@/components/site-shell";
import { categoryForTopic, knowledgeCategories } from "@/lib/content-categories";
import { getSiteData, knowledgeSlug } from "@/lib/site-data";
import { pageMetadata } from "@/lib/site-meta";

export const instant = false;
export const metadata = pageMetadata("Cerita dan Pengetahuan Batak", "Baca catatan yang tersedia tentang marga, tarombo, partuturan, Dalihan Na Tolu, adat, ulos, dan enam puak Batak.", "/pengetahuan");
export default async function KnowledgeIndex() {
  const data = await getSiteData();
  return <main className="page-shell"><Breadcrumbs items={[{ label: "Pengetahuan Batak" }]} /><header className="page-hero"><span className="eyebrow">CERITA DAN WAWASAN</span><h1>Pengetahuan Batak</h1><p>Catatan tentang marga, tarombo, adat, dan kehidupan orang Batak. Cerita tarombo kadang punya beberapa versi; semuanya kami tampilkan sesuai bahan yang tersedia.</p></header><section aria-labelledby="category-title"><h2 id="category-title" className="subheading">Pilih cerita yang ingin dibaca</h2><div className="category-grid">{knowledgeCategories.map((category) => <div className="category-card" key={category.value}><span>◇</span><strong>{category.label}</strong><small>{data.knowledge.filter((entry) => categoryForTopic(entry.topic, entry.title) === category.value).length} cerita</small></div>)}</div></section><ContentFilter items={data.knowledge.map((entry) => ({ id: entry.id, title: entry.title || "Catatan budaya Batak", description: entry.content, category: categoryForTopic(entry.topic, entry.title), href: `/pengetahuan/${knowledgeSlug(entry)}`, meta: entry.source_title ? `Rujukan: ${entry.source_title}` : undefined }))} categories={[...knowledgeCategories]} searchLabel="Cari cerita, marga, atau adat..." emptyText="Belum ada catatan yang cocok. Coba kata lain, ya." /><div className="notice index-note">Catatan ini untuk berbagi wawasan, bukan menetapkan silsilah seseorang. <Link href="/pedoman-komunitas">Baca pedoman bersama →</Link></div></main>;
}
