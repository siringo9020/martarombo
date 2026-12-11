import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/site-shell";
import { categoryForTopic, knowledgeCategories } from "@/lib/content-categories";
import { getSiteData, knowledgeSlug, margaSlug, siteUrl } from "@/lib/site-data";
import { jsonLd, pageMetadata } from "@/lib/site-meta";

export const instant = false;
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const { knowledge } = await getSiteData();
  const entry = knowledge.find((item) => knowledgeSlug(item) === slug);
  if (!entry) return { robots: { index: false } };
  return pageMetadata(`${entry.title || "Pengetahuan Batak"} â€“ Martarombo`, entry.content.slice(0, 155), `/pengetahuan/${slug}`, entry.content.length < 150);
}
export default async function KnowledgeDetail({ params }: Props) {
  const slug = (await params).slug;
  const data = await getSiteData();
  const entry = data.knowledge.find((item) => knowledgeSlug(item) === slug);
  if (!entry) notFound();
  const category = knowledgeCategories.find((item) => item.value === categoryForTopic(entry.topic, entry.title))?.label ?? "Pengetahuan Batak";
  const group = data.puak.find((item) => item.id === entry.ethnic_group_id);
  const clan = data.marga.find((item) => item.id === entry.subject_clan_id);
  const related = data.knowledge.filter((item) => item.id !== entry.id && ((entry.variant_group_key && item.variant_group_key === entry.variant_group_key) || (entry.subject_clan_id && item.subject_clan_id === entry.subject_clan_id))).slice(0, 6);
  return <main className="page-shell">{jsonLd({ "@context": "https://schema.org", "@type": "Article", headline: entry.title || "Pengetahuan Batak", description: entry.content.slice(0, 155), dateModified: entry.updated_at, mainEntityOfPage: `${siteUrl()}/pengetahuan/${slug}` })}<Breadcrumbs items={[{ label: "Pengetahuan", href: "/pengetahuan" }, { label: entry.title || "Materi" }]} /><header className="page-hero"><span className="eyebrow">{category.toUpperCase()}</span><h1>{entry.title || "Materi Pengetahuan Batak"}</h1><p>Catatan dari Knowledge Base Martarombo. Keterangan versi dan sumber ditampilkan bila tersedia.</p></header><div className="page-grid"><article className="prose-card article-body"><div className="article-meta"><span>{category}</span>{group && <span>{group.name}</span>}{clan && <span>{clan.name}</span>}{entry.version_label !== "unspecified" && <span>Versi: {entry.version_label}</span>}</div><p>{entry.content}</p>{entry.notes && <div className="notice"><strong>Catatan:</strong> {entry.notes}</div>}{entry.source_title && <section><h2>Sumber dan konteks</h2><p>{entry.source_url ? <a className="source-link" href={entry.source_url} target="_blank" rel="noopener noreferrer">{entry.source_title} â†—</a> : entry.source_title}{entry.source_locator && ` Â· ${entry.source_locator}`}</p></section>}{!entry.source_title && <p className="notice">Entri ini belum mencantumkan sumber formal. Gunakan sebagai bahan percakapan, bukan kepastian silsilah pribadi.</p>}</article><aside className="side-card"><h2>Konteks terkait</h2>{group && <p>Puak: <Link href={`/puak/${group.code.replaceAll("_", "-")}`}>{group.name}</Link></p>}{clan && <p>Marga: <Link href={`/marga-tarombo/${margaSlug(clan, data.marga, data.puak)}`}>{clan.name}</Link></p>}<div className="related-list">{related.map((item) => <Link key={item.id} href={`/pengetahuan/${knowledgeSlug(item)}`}>{item.title || "Materi terkait"} â†’</Link>)}{!related.length && <p>Materi terkait belum tersedia.</p>}</div></aside></div></main>;
}
