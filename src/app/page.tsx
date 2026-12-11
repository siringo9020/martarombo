import Link from "next/link";
import AnonymousSession from "@/components/anonymous-session";
import { getSiteData, knowledgeSlug, puakSlug, siteUrl } from "@/lib/site-data";
import { jsonLd, pageMetadata } from "@/lib/site-meta";

export const instant = false;
export const metadata = pageMetadata(
  "Martarombo Online – Chat dan Komunitas Orang Batak",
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
    <section className="content-section" aria-labelledby="marga-title"><div className="section-heading"><span className="eyebrow">MARGA & TAROMBO</span><h2 id="marga-title">Kenali Marga dan Tarombo Batak</h2><p>Enam puak punya nama marga dan cerita yang beragam. Cari nama yang tercatat; cerita tarombo kami tampilkan bila sudah tersedia.</p></div><div className="feature-grid"><article className="feature-card"><span className="feature-icon">◇</span><h3>Katalog marga</h3><p>Cari nama marga dari puakmu, lalu pilih untuk ikut menyapa.</p><Link href="/marga-tarombo">Cari marga <span aria-hidden="true">→</span></Link></article><article className="feature-card"><span className="feature-icon">▤</span><h3>Cerita tarombo</h3><p>Setiap keluarga bisa menyimpan tuturan yang berbeda. Baca cerita yang sudah dibagikan.</p><Link href="/pengetahuan">Baca ceritanya <span aria-hidden="true">→</span></Link></article><article className="feature-card"><span className="feature-icon">♧</span><h3>Saling menyapa</h3><p>Sapa anggota yang hadir. Jika sama-sama mau, lanjutkan lewat pesan, suara, atau video.</p><Link href="/#mulai">Cari kawan ngobrol <span aria-hidden="true">→</span></Link></article></div></section>
    <section className="content-section cream-section" aria-labelledby="puak-title"><div className="section-heading"><span className="eyebrow">ENAM PUAK BATAK</span><h2 id="puak-title">Mengenal Enam Puak Batak</h2><p>Nama marga dikelompokkan menurut puak supaya asal pencatatannya mudah dilihat.</p></div><div className="puak-grid">{data.puak.length ? data.puak.map((group) => <Link className="puak-card" href={`/puak/${puakSlug(group)}`} key={group.id}><span className="puak-mark">✦</span><strong>{group.name}</strong><small>{data.marga.filter((clan) => clan.ethnic_group_id === group.id).length} marga tercatat</small><span className="card-arrow">↗</span></Link>) : <p className="empty-card">Daftar marga belum terbuka. Coba lagi sebentar, ya.</p>}</div></section>
    <section className="content-section" aria-labelledby="knowledge-title"><div className="section-heading"><span className="eyebrow">BELAJAR BERSAMA</span><h2 id="knowledge-title">Cerita Budaya dan Adat Batak</h2><p>Bacaan ini berasal dari catatan Martarombo. Ceritanya akan bertambah seiring waktu.</p></div><div className="feature-grid">{featured.length ? featured.map((entry) => <article className="feature-card" key={entry.id}><span className="feature-icon">▤</span><small className="topic-label">{entry.topic.replaceAll("_", " ")}</small><h3>{entry.title || "Catatan budaya Batak"}</h3><p>{entry.content.slice(0, 150)}…</p><Link href={`/pengetahuan/${knowledgeSlug(entry)}`}>Baca cerita <span aria-hidden="true">→</span></Link></article>) : <p className="empty-card">Cerita baru sedang kami siapkan.</p>}</div></section>
    <section className="join-banner"><div><span className="eyebrow">MULAI BERGABUNG</span><h2>Ada kawan semarga? Mari menyapa.</h2><p>Pilih puak dan marga, lalu sapa kawan yang sedang hadir.</p></div><Link className="button button-light" href="/#mulai">Mari Bergabung →</Link></section>
  </main>;
}
