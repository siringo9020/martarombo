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
  const clan = data.marga.find((item) => margaSlug(item, data.marga, data.puak) === slug);
  if (!clan) return { robots: { index: false } };
  const group = data.puak.find((item) => item.id === clan.ethnic_group_id);
  const hasKnowledge = data.knowledge.some((item) => item.subject_clan_id === clan.id);
  return pageMetadata(`Marga ${clan.name} â€“ ${group?.name || "Batak"}`, `Lihat marga ${clan.name} dalam katalog ${group?.name || "Batak"} dan baca materi tarombo yang tersedia di Martarombo.`, `/marga-tarombo/${slug}`, !hasKnowledge);
}
export default async function MargaDetail({ params }: Props) {
  const slug = (await params).slug;
  const data = await getSiteData();
  const clan = data.marga.find((item) => margaSlug(item, data.marga, data.puak) === slug);
  if (!clan) notFound();
  const group = data.puak.find((item) => item.id === clan.ethnic_group_id);
  const entries = data.knowledge.filter((item) => item.subject_clan_id === clan.id);
  const aliases = data.aliases.filter((item) => item.clan_id === clan.id);
  return <main className="page-shell"><Breadcrumbs items={[{ label: "Marga & Tarombo", href: "/marga-tarombo" }, { label: clan.name }]} /><header className="page-hero"><span className="eyebrow">KATALOG MARGA</span><h1>Marga {clan.name}</h1><p>{group?.name || "Puak Batak"} Â· Informasi katalog dan materi pengetahuan yang saat ini tersedia.</p></header><div className="page-grid"><div className="prose-card"><section><h2>Data katalog</h2><p>Marga {clan.name} tercatat dalam katalog {group?.name || "Martarombo"}. Pencatatan nama tidak dengan sendirinya membuktikan hubungan silsilah antarpengunjung atau antarmarga.</p>{aliases.length > 0 && <p>Variasi penulisan yang tercatat: {aliases.map((item) => item.alias).join(", ")}.</p>}</section><section><h2>Asal-usul dan tarombo</h2>{entries.length ? <><p>Berikut materi yang terkait langsung dengan marga ini. Beberapa versi dapat tersedia berdampingan.</p><div className="related-list">{entries.map((entry) => <Link key={entry.id} href={`/pengetahuan/${knowledgeSlug(entry)}`}>{entry.title || entry.topic} {entry.version_label !== "unspecified" ? `Â· ${entry.version_label}` : ""} â†’</Link>)}</div></> : <div className="notice">Materi tarombo atau asal-usul untuk marga ini belum tersedia di Knowledge Base. Nama tetap dapat dipilih sebagai identitas di ruang percakapan.</div>}</section></div><aside className="side-card"><h2>Jelajahi puak</h2>{group ? <p><Link href={`/puak/${puakSlug(group)}`}>Lihat {group.name} â†’</Link></p> : null}<h2>Mulai percakapan</h2><p>Pilih puak dan marga di beranda untuk memperoleh identitas sementara.</p><Link className="button button-primary" href="/#mulai">Masuk ke Martarombo</Link></aside></div></main>;
}
