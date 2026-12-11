import Link from "next/link";
import ContentFilter from "@/components/content-filter";
import { Breadcrumbs } from "@/components/site-shell";
import { getSiteData, margaSlug, puakSlug } from "@/lib/site-data";
import { pageMetadata } from "@/lib/site-meta";

export const instant = false;
export const metadata = pageMetadata("Marga dan Tarombo Batak", "Jelajahi katalog marga Batak Toba, Karo, Simalungun, Pakpak, Angkola, dan Mandailing, serta materi tarombo yang tersedia.", "/marga-tarombo");
export default async function MargaIndex() {
  const data = await getSiteData();
  return <main className="page-shell"><Breadcrumbs items={[{ label: "Marga & Tarombo" }]} /><header className="page-hero"><span className="eyebrow">KATALOG ENAM PUAK</span><h1>Marga & Tarombo Batak</h1><p>Cari marga berdasarkan puak. Katalog mencatat nama dan variasi ejaan; materi asal-usul atau tarombo hanya muncul bila tersedia dalam Knowledge Base.</p></header><section aria-labelledby="groups-title"><h2 id="groups-title" className="subheading">Pilih puak Batak</h2><div className="puak-grid">{data.puak.map((group) => <Link className="puak-card" key={group.id} href={`/puak/${puakSlug(group)}`}><span className="puak-mark">âœ¦</span><strong>{group.name}</strong><small>{data.marga.filter((clan) => clan.ethnic_group_id === group.id).length} marga tercatat</small><span className="card-arrow">â†—</span></Link>)}</div></section><section aria-labelledby="all-marga-title"><h2 id="all-marga-title" className="subheading">Daftar marga Aâ€“Z</h2><ContentFilter items={data.marga.map((clan) => ({ id: clan.id, title: clan.name, description: data.knowledge.some((entry) => entry.subject_clan_id === clan.id) ? "Materi pengetahuan tersedia" : "Nama tercatat dalam katalog; materi tarombo belum tersedia.", category: clan.ethnic_group_id, href: `/marga-tarombo/${margaSlug(clan, data.marga, data.puak)}`, meta: data.puak.find((group) => group.id === clan.ethnic_group_id)?.name }))} categories={data.puak.map((group) => ({ value: group.id, label: group.name }))} searchLabel="Cari nama marga..." emptyText="Tidak ada marga yang cocok. Coba nama atau puak lain." /></section></main>;
}
