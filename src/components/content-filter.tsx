"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export type ContentItem = { id: string; title: string; description: string; category: string; href: string; meta?: string };

export default function ContentFilter({ items, categories, searchLabel, emptyText }: { items: ContentItem[]; categories: { value: string; label: string }[]; searchLabel: string; emptyText: string }) {
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("all");
  const [visible, setVisible] = useState(36);
  const results = useMemo(() => items.filter((item) => (category === "all" || item.category === category) && (!term || `${item.title} ${item.description} ${item.meta ?? ""}`.toLowerCase().includes(term.toLowerCase()))), [items, term, category]);
  return <section className="page-search-results" aria-label="Cari cerita dan pengetahuan"><div className="catalog-toolbar"><label className="sr-only" htmlFor="content-search">{searchLabel}</label><input id="content-search" type="search" value={term} onChange={(event) => { setTerm(event.target.value); setVisible(36); }} placeholder={searchLabel} /><label className="sr-only" htmlFor="content-category">Pilih topik</label><select id="content-category" value={category} onChange={(event) => { setCategory(event.target.value); setVisible(36); }}><option value="all">Semua topik</option>{categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div><p className="result-count" aria-live="polite">{results.length} cerita dan catatan</p>{results.length ? <><div className="catalog-grid">{results.slice(0, visible).map((item) => <Link className="catalog-item" href={item.href} key={item.id}><small className="topic-label">{categories.find((group) => group.value === item.category)?.label ?? item.category}</small><strong>{item.title}</strong><small>{item.description.slice(0, 100)}{item.description.length > 100 ? "…" : ""}</small>{item.meta && <small>{item.meta}</small>}</Link>)}</div>{results.length > visible && <button type="button" className="button button-outline load-more" onClick={() => setVisible((count) => count + 36)}>Lihat catatan lainnya</button>}</> : <div className="empty-card">{emptyText}</div>}</section>;
}
