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
  return pageMetadata(`${clan.name}: Marga ${group?.name || "Batak"}`, `Kenali nama marga ${clan.name} di ${group?.name || "Batak"} dan baca cerita yang tersedia di Martarombo.`, `/marga-tarombo/${slug}`, !hasKnowledge);
}
export default async function MargaDetail({ params }: Props) {
  const slug = (await params).slug;
  const data = await getSiteData();
  const clan = data.marga.find((item) => margaSlug(item, data.marga, data.puak) === slug);
  if (!clan) notFound();
  const group = data.puak.find((item) => item.id === clan.ethnic_group_id);
  const entries = data.knowledge.filter((item) => item.subject_clan_id === clan.id);
  const aliases = data.aliases.filter((item) => item.clan_id === clan.id);
  return <main className="page-shell"><Breadcrumbs items={[{ label: "Marga & Tarombo", href: "/marga-tarombo" }, { label: clan.name }]} /><header className="page-hero"><span className="eyebrow">CERITA MARGA</span><h1>Marga {clan.name}</h1><p>{group?.name || "Puak Batak"} · Nama dan cerita yang sudah tercatat di Martarombo.</p></header><div className="page-grid"><div className="prose-card"><section><h2>Tentang pencatatan marga</h2><p>Nama {clan.name} tercatat dalam daftar marga {group?.name || "Batak"}. Pencatatan ini membantu pencarian; nama yang sama tidak otomatis membuktikan hubungan keturunan.</p>{aliases.length > 0 && <p>Nama ini juga tercatat dengan ejaan: {aliases.map((item) => item.alias).join(", ")}.</p>}</section><section><h2>Cerita asal-usul dan tarombo</h2>{entries.length ? <><p>Berikut cerita yang tersedia tentang marga ini. Jika ada beberapa tuturan, masing-masing tetap ditampilkan sebagai versinya.</p><div className="related-list">{entries.map((entry) => <Link key={entry.id} href={`/pengetahuan/${knowledgeSlug(entry)}`}>{entry.title || entry.topic} {entry.version_label !== "unspecified" ? `· ${entry.version_label}` : ""} →</Link>)}</div></> : <div className="notice">Belum ada cerita asal-usul atau tarombo untuk marga ini di Martarombo. Margamu tetap bisa dipilih saat bergabung.</div>}</section></div><aside className="side-card"><h2>Puak terkait</h2>{group ? <p><Link href={`/puak/${puakSlug(group)}`}>Lihat {group.name} →</Link></p> : null}<h2>Ikut menyapa</h2><p>Pilih puak dan marga di beranda, lalu bergabung dengan obrolan.</p><Link className="button button-primary" href="/#mulai">Mari Bergabung</Link></aside></div></main>;
}
