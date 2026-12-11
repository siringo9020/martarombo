import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/site-shell";
import { getSiteData, knowledgeSlug, margaSlug, puakSlug } from "@/lib/site-data";
import { pageMetadata } from "@/lib/site-meta";

export const instant = false;
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const data = await getSiteData();
  const group = data.puak.find((item) => puakSlug(item) === slug);
  return group ? pageMetadata(`${group.name} â€“ Marga dan Pengetahuan`, `Jelajahi marga ${group.name} dan materi budaya yang tersedia dalam katalog Martarombo.`, `/puak/${slug}`) : { robots: { index: false } };
}
export default async function PuakDetail({ params }: Props) {
  const slug = (await params).slug;
  const data = await getSiteData();
  const group = data.puak.find((item) => puakSlug(item) === slug);
  if (!group) notFound();
  const clans = data.marga.filter((item) => item.ethnic_group_id === group.id);
  const entries = data.knowledge.filter((item) => item.ethnic_group_id === group.id);
  return <main className="page-shell"><Breadcrumbs items={[{ label: "Marga & Tarombo", href: "/marga-tarombo" }, { label: group.name }]} /><header className="page-hero"><span className="eyebrow">ENAM PUAK BATAK</span><h1>{group.name}</h1><p>Jelajahi {clans.length} nama marga dalam katalog dan pengetahuan yang sudah tersedia untuk puak ini.</p></header><div className="page-grid"><div className="prose-card"><section><h2>Gambaran umum</h2><p>{group.name} adalah salah satu dari enam puak yang dicakup katalog Martarombo. Katalog membedakan puak agar marga tetap memiliki konteks; nama yang mirip tidak otomatis menunjukkan hubungan keturunan.</p>{group.description && <p>{group.description}</p>}</section><section><h2>Marga dalam {group.name}</h2><div className="name-list">{clans.map((clan) => <Link key={clan.id} href={`/marga-tarombo/${margaSlug(clan, data.marga, data.puak)}`}>{clan.name}</Link>)}</div></section></div><aside className="side-card"><h2>Pengetahuan terkait</h2>{entries.length ? <div className="related-list">{entries.slice(0, 10).map((entry) => <Link key={entry.id} href={`/pengetahuan/${knowledgeSlug(entry)}`}>{entry.title || "Materi pengetahuan"} â†’</Link>)}</div> : <p>Materi khusus puak ini sedang dikembangkan.</p>}<h2>Puak lain</h2><div className="related-list">{data.puak.filter((item) => item.id !== group.id).map((item) => <Link key={item.id} href={`/puak/${puakSlug(item)}`}>{item.name} â†’</Link>)}</div></aside></div></main>;
}
