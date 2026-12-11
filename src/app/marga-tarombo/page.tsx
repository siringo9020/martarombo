import Link from "next/link";
import ContentFilter from "@/components/content-filter";
import { Breadcrumbs } from "@/components/site-shell";
import { getSiteData, margaSlug, puakSlug } from "@/lib/site-data";
import { pageMetadata } from "@/lib/site-meta";

export const instant = false;
export const metadata = pageMetadata("Marga dan Tarombo Batak", "Cari marga dari enam puak Batak dan baca kisah tarombo yang sudah tercatat di Martarombo.", "/marga-tarombo");
export default async function MargaIndex() {
  const data = await getSiteData();
  return <main className="page-shell"><Breadcrumbs items={[{ label: "Marga & Tarombo" }]} /><header className="page-hero"><span className="eyebrow">ENAM PUAK, BANYAK CERITA</span><h1>Marga dan Tarombo Batak</h1><p>Margamu dari puak mana? Cari namanya di bawah. Kalau ada cerita asal-usul atau tarombo di Martarombo, kamu bisa membacanya dari halaman marga.</p></header><section aria-labelledby="groups-title"><h2 id="groups-title" className="subheading">Pilih puakmu</h2><div className="puak-grid">{data.puak.map((group) => <Link className="puak-card" key={group.id} href={`/puak/${puakSlug(group)}`}><span className="puak-mark">✦</span><strong>{group.name}</strong><small>{data.marga.filter((clan) => clan.ethnic_group_id === group.id).length} nama marga</small><span className="card-arrow">↗</span></Link>)}</div></section><section aria-labelledby="all-marga-title"><h2 id="all-marga-title" className="subheading">Semua marga</h2><ContentFilter items={data.marga.map((clan) => ({ id: clan.id, title: clan.name, description: data.knowledge.some((entry) => entry.subject_clan_id === clan.id) ? "Ada cerita terkait di Martarombo" : "Belum ada catatan tarombo untuk marga ini.", category: clan.ethnic_group_id, href: `/marga-tarombo/${margaSlug(clan, data.marga, data.puak)}`, meta: data.puak.find((group) => group.id === clan.ethnic_group_id)?.name }))} categories={data.puak.map((group) => ({ value: group.id, label: group.name }))} searchLabel="Cari margamu..." emptyText="Belum ketemu? Coba ejaan lain atau pilih puak yang berbeda." /></section></main>;
}
