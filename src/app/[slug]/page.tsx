import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/site-shell";
import { staticPages } from "@/lib/static-pages";
import { pageMetadata } from "@/lib/site-meta";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() { return Object.keys(staticPages).map((slug) => ({ slug })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = staticPages[slug];
  return page ? pageMetadata(`${page.title} – Martarombo`, page.description, `/${slug}`) : { robots: { index: false } };
}
export default async function InformationPage({ params }: Props) {
  const { slug } = await params;
  const page = staticPages[slug];
  if (!page) notFound();
  return <main className="page-shell"><Breadcrumbs items={[{ label: page.title }]} /><header className="page-hero"><span className="eyebrow">{page.eyebrow}</span><h1>{page.title}</h1><p>{page.description}</p></header><div className="page-grid"><div className="prose-card">{page.sections.map((section) => <section key={section.heading}><h2>{section.heading}</h2>{section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}{section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}</section>)}</div><aside className="side-card"><h2>Mau lanjut ke mana?</h2><p>Cari nama marga, baca cerita yang ada, atau bergabung untuk menyapa.</p><div className="related-list"><Link href="/marga-tarombo">Marga & Tarombo →</Link><Link href="/pengetahuan">Pengetahuan Batak →</Link><Link href="/#mulai">Mari Bergabung →</Link></div></aside></div></main>;
}
