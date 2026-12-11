import Link from "next/link";
import AnonymousSession from "@/components/anonymous-session";
import { getSiteData, knowledgeSlug, puakSlug, siteUrl } from "@/lib/site-data";
import { jsonLd, pageMetadata } from "@/lib/site-meta";

export const instant = false;
export const metadata = pageMetadata(
  "Martarombo Online â€“ Chat dan Komunitas Orang Batak",
  "Martarombo Online adalah ruang percakapan dan komunitas orang Batak untuk berkenalan, chat dengan sesama orang Batak, mengenal marga, menelusuri tarombo, serta berbagi pengetahuan budaya dan adat Batak.",
  "/"
);

export default async function Home() {
  const data = await getSiteData();
  const featured = data.knowledge.filter((entry) => ["dalihan_na_tolu", "tarombo", "custom", "marga"].includes(entry.topic)).slice(0, 3);
  return <main>
    {jsonLd({ "@context": "https://schema.org", "@graph": [
      { "@type": "Organization", name: "Martarombo", url: siteUrl(), logo: `${siteUrl()}/logo.svg` },
      { "@type": "WebSite", name: "Martarombo", url: siteUrl(), inLanguage: "id-ID" },
      { "@type": "WebPage", name: "Martarombo Online", url: siteUrl(), inLanguage: "id-ID" },
      { "@type": "WebApplication", name: "Martarombo Online", url: siteUrl(), applicationCategory: "SocialNetworkingApplication", operatingSystem: "Web", description: "Ruang percakapan dan pengetahuan budaya Batak." },
    ] })}
    <AnonymousSession knowledge={featured} />
    <section className="content-section" aria-labelledby="marga-title"><div className="section-heading"><span className="eyebrow">MARGA & TAROMBO</span><h2 id="marga-title">Kenali Marga dan Tarombo Batak</h2><p>Jelajahi katalog marga dari enam puak. Materi tarombo ditampilkan hanya bila tersedia dalam Knowledge Base.</p></div><div className="feature-grid"><article className="feature-card"><span className="feature-icon">â—‡</span><h3>Katalog marga</h3><p>Temukan marga yang tercatat menurut puak dan pilih identitas yang dekat dengan asalmu.</p><Link href="/marga-tarombo">Jelajahi marga <span aria-hidden="true">â†’</span></Link></article><article className="feature-card"><span className="feature-icon">â–¤</span><h3>Pengetahuan tarombo</h3><p>Baca catatan yang tersedia, termasuk berbagai versi cerita yang dapat hidup berdampingan.</p><Link href="/pengetahuan">Baca pengetahuan <span aria-hidden="true">â†’</span></Link></article><article className="feature-card"><span className="feature-icon">â™§</span><h3>Percakapan langsung</h3><p>Berbincang dengan anggota yang online melalui pesan sementara, audio, atau video.</p><Link href="/#mulai">Mulai berbincang <span aria-hidden="true">â†’</span></Link></article></div></section>
    <section className="content-section cream-section" aria-labelledby="puak-title"><div className="section-heading"><span className="eyebrow">ENAM PUAK BATAK</span><h2 id="puak-title">Mengenal Enam Puak Batak</h2><p>Katalog Martarombo tersusun menurut puak agar nama marga tetap berada dalam konteksnya.</p></div><div className="puak-grid">{data.puak.length ? data.puak.map((group) => <Link className="puak-card" href={`/puak/${puakSlug(group)}`} key={group.id}><span className="puak-mark">âœ¦</span><strong>{group.name}</strong><small>{data.marga.filter((clan) => clan.ethnic_group_id === group.id).length} marga tercatat</small><span className="card-arrow">â†—</span></Link>) : <p className="empty-card">Katalog sedang tidak tersedia. Coba kembali nanti.</p>}</div></section>
    <section className="content-section" aria-labelledby="knowledge-title"><div className="section-heading"><span className="eyebrow">BELAJAR BERSAMA</span><h2 id="knowledge-title">Pengetahuan Budaya dan Adat Batak</h2><p>Materi awal berasal dari Knowledge Base Martarombo dan terus dapat dikembangkan.</p></div><div className="feature-grid">{featured.length ? featured.map((entry) => <article className="feature-card" key={entry.id}><span className="feature-icon">â–¤</span><small className="topic-label">{entry.topic.replaceAll("_", " ")}</small><h3>{entry.title || "Materi pengetahuan"}</h3><p>{entry.content.slice(0, 150)}â€¦</p><Link href={`/pengetahuan/${knowledgeSlug(entry)}`}>Baca materi <span aria-hidden="true">â†’</span></Link></article>) : <p className="empty-card">Materi pengetahuan sedang dikembangkan.</p>}</div></section>
    <section className="join-banner"><div><span className="eyebrow">MULAI BERGABUNG</span><h2>Mulai Bergabung di Martarombo Online</h2><p>Pilih puak dan marga, lalu sapa anggota yang sedang online.</p></div><Link className="button button-light" href="/#mulai">Masuk dan mulai percakapan â†’</Link></section>
  </main>;
}
