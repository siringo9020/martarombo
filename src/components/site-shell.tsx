import Link from "next/link";
import { siteUrl } from "@/lib/site-data";

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return <Link className={`brand ${inverse ? "brand-dark" : ""}`} href="/" aria-label="Martarombo, kembali ke beranda">
    <svg className="brand-icon" viewBox="0 0 48 56" fill="none" aria-hidden="true"><path d="M24 2 8 20l16 34 16-34L24 2Z" stroke="currentColor" strokeWidth="2.5"/><path d="M24 8v37M8 20h32M12 29h24M16 37h16M24 8 14 20l10 27 10-27L24 8Z" stroke="currentColor" strokeWidth="2"/><path d="m5 13 8-6 4 10M43 13l-8-6-4 10" stroke="currentColor" strokeWidth="2"/></svg>
    <span><strong>Martarombo</strong><small>Tempat Saling Menyapa</small></span>
  </Link>;
}

const mainLinks = [
  ["Beranda", "/"], ["Tentang", "/tentang"], ["Pengetahuan", "/pengetahuan"],
  ["Marga & Tarombo", "/marga-tarombo"], ["Bantuan", "/bantuan"],
] as const;

export function SiteHeader() {
  return <header className="site-header"><div className="site-header-inner">
    <Brand />
    <nav className="desktop-nav" aria-label="Navigasi utama">{mainLinks.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</nav>
    <Link className="header-cta" href="/#mulai">Mari Bergabung</Link>
    <details className="mobile-nav"><summary aria-label="Buka navigasi">☰ <span>Menu</span></summary><nav aria-label="Navigasi seluler">{mainLinks.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}<Link href="/#mulai">Mari Bergabung</Link></nav></details>
  </div></header>;
}

export function SiteFooter() {
  return <footer className="site-footer"><div className="footer-pattern" aria-hidden="true"/><div className="footer-inner">
    <div><Brand /><p>Tempat sesama orang Batak saling menyapa, berbagi cerita, dan mengenal adat bersama.</p></div>
    <div><h2>Jelajahi</h2><Link href="/">Beranda</Link><Link href="/pengetahuan">Pengetahuan</Link><Link href="/marga-tarombo">Marga & Tarombo</Link><Link href="/puak/batak-toba">Enam Puak</Link></div>
    <div><h2>Informasi</h2><Link href="/tentang">Tentang</Link><Link href="/bantuan">Bantuan</Link><Link href="/kontak">Kontak</Link></div>
    <div><h2>Legal & komunitas</h2><Link href="/privasi">Kebijakan Privasi</Link><Link href="/syarat-ketentuan">Syarat dan Ketentuan</Link><Link href="/pedoman-komunitas">Pedoman Komunitas</Link></div>
  </div><div className="footer-bottom">© Martarombo. Semoga setiap obrolan menambah kawan dan persaudaraan.</div></footer>;
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  const trail = [{ label: "Beranda", href: "/" }, ...items];
  const structured = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: trail.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.label, ...(item.href ? { item: `${siteUrl()}${item.href}` } : {}) })) };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} /><nav aria-label="Breadcrumb" className="breadcrumbs"><ol><li><Link href="/">Beranda</Link></li>{items.map((item) => <li key={`${item.label}:${item.href ?? ""}`}>{item.href ? <Link href={item.href}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}</li>)}</ol></nav></>;
}
