"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Source = { id: string; title: string; verification_status: string; source_url: string | null };
type Group = { id: string; name: string };
type Clan = { id: string; name: string; ethnic_group_id: string };
type Person = { id: string; display_name: string; verification_status: string };
type Entry = { id: string; title: string | null; notes: string | null; content: string; topic: string; verification_status: string; certainty: string; version_label: string; is_public: boolean };

const topics = ["puak", "marga", "history", "origin", "custom", "tarombo", "ancestor", "ancestry", "generation", "kinship", "clan_relationship", "partuturan", "dalihan_na_tolu", "historical_note", "other"];
const statuses = ["unreviewed", "supported", "disputed", "rejected"];
const topicLabels: Record<string, string> = { puak: "Puak", marga: "Marga", history: "Sejarah", origin: "Asal-usul", custom: "Adat", tarombo: "Tarombo", ancestor: "Leluhur", ancestry: "Keturunan", generation: "Generasi", kinship: "Kekerabatan", clan_relationship: "Hubungan antarmarga", partuturan: "Partuturan", dalihan_na_tolu: "Dalihan Na Tolu", historical_note: "Catatan sejarah", other: "Lainnya" };
const statusLabels: Record<string, string> = { unreviewed: "Belum ditinjau", reviewed: "Sudah ditinjau", supported: "Didukung", disputed: "Diperdebatkan", rejected: "Ditolak" };
const certaintyLabels: Record<string, string> = { unknown: "Belum diketahui", low: "Rendah", medium: "Sedang", high: "Tinggi" };
const sourceTypeLabels: Record<string, string> = { book: "Buku", manuscript: "Naskah", archive: "Arsip", academic: "Karya akademik", oral_history: "Cerita lisan", website: "Situs web", other: "Lainnya" };
const stanceLabels: Record<string, string> = { supports: "Mendukung catatan", conflicts: "Berbeda dengan catatan", context: "Memberi konteks" };
const inputClass = "w-full rounded-lg border border-[#d8c7b9] bg-white px-3 py-2 text-sm focus:border-[#b5121b]";
const buttonClass = "rounded-full bg-[#b5121b] px-4 py-2 text-sm font-semibold text-white hover:bg-[#790d16] disabled:opacity-50";

export default function TaromboAdminPage() {
  const supabase = useMemo(() => createClient(), []);
  const [adminId, setAdminId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [clans, setClans] = useState<Clan[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [editingId, setEditingId] = useState("");

  const refresh = useCallback(async () => {
    const [sourceResult, groupResult, clanResult, peopleResult, entryResult] = await Promise.all([
      supabase.from("clan_sources").select("id,title,verification_status,source_url").order("title").limit(1000),
      supabase.from("ethnic_groups").select("id,name").order("name"),
      supabase.from("clans").select("id,name,ethnic_group_id").eq("is_active", true).order("name").limit(1000),
      supabase.from("tarombo_people").select("id,display_name,verification_status").order("created_at", { ascending: false }).limit(100),
      supabase.from("kb_entries").select("id,title,notes,content,topic,verification_status,certainty,version_label,is_public").order("created_at", { ascending: false }).limit(100),
    ]);
    for (const result of [sourceResult, groupResult, clanResult, peopleResult, entryResult]) if (result.error) throw result.error;
    setSources((sourceResult.data ?? []) as Source[]);
    setGroups((groupResult.data ?? []) as Group[]);
    setClans((clanResult.data ?? []) as Clan[]);
    setPeople((peopleResult.data ?? []) as Person[]);
    setEntries((entryResult.data ?? []) as Entry[]);
  }, [supabase]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session.session?.user) {
        if (active) { setNotice("Mulai dari beranda dulu supaya pengelola dapat dikenali."); setLoading(false); }
        return;
      }
      const userId = session.session.user.id;
      const { data, error } = await supabase.from("kb_admins").select("user_id").eq("user_id", userId).maybeSingle();
      if (!active) return;
      if (error) setNotice(error.message);
      else if (!data) setNotice("Akses pengelola catatan Tarombo belum diberikan untuk sesi ini.");
      else {
        setAdminId(userId);
        try { await refresh(); } catch { setNotice("Catatan belum bisa dimuat. Coba lagi sebentar."); }
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [supabase, refresh]);

  async function write(action: () => PromiseLike<{ error: { message: string } | null }>, form?: HTMLFormElement) {
    setBusy(true); setNotice("");
    try {
      const result = await action();
      if (result.error) throw new Error(result.error.message);
      form?.reset();
      await refresh();
      setNotice("Tersimpan. Keterangan peninjauan menjadi konteks, bukan syarat untuk memakai catatan.");
    } catch {
      setNotice("Perubahan belum tersimpan. Coba lagi; kalau masih gagal, periksa akses pengelola.");
    } finally { setBusy(false); }
  }

  const value = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
  const optional = (data: FormData, key: string) => value(data, key) || null;
  const editingEntry = entries.find((entry) => entry.id === editingId);

  if (loading) return <main className="page-shell">Sebentar, memeriksa akses pengelola...</main>;
  if (!adminId) return <main className="page-shell"><div className="prose-card"><h1 className="text-2xl font-bold text-[#790d16]">Pengelolaan pengetahuan</h1><p className="mt-4">{notice}</p></div></main>;

  return <main className="page-shell admin-page space-y-8">
    <header className="page-hero"><span className="eyebrow">RUANG PENGELOLA</span><h1>Catatan Tarombo dan Budaya</h1><p>Tambahkan cerita, pengetahuan adat, atau tarombo. Cantumkan asal informasi dan rujukan bila ada; beberapa versi boleh tetap berdampingan.</p></header>
    {notice && <p role="status" className="rounded bg-amber-50 p-3 text-sm">{notice}</p>}

    <section className="rounded-xl border p-5"><h2 className="text-xl font-semibold">Rujukan</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const url = optional(data, "url"); if (url && sources.some((source) => source.source_url === url)) { setNotice("Rujukan dengan tautan ini sudah ada. Pilih dari daftar yang tersedia."); return; } void write(() => supabase.from("clan_sources").insert({ title: value(data, "title"), author: optional(data, "author"), publisher: optional(data, "publisher"), publication_year: optional(data, "year") ? Number(value(data, "year")) : null, source_type: value(data, "type"), source_url: url, description: optional(data, "description"), verification_status: "unreviewed", is_published: false }), form); }}>
        <input className={inputClass} name="title" placeholder="Judul buku, tulisan, atau cerita" required />
        <select className={inputClass} name="type">{["book", "manuscript", "archive", "academic", "oral_history", "website", "other"].map((kind) => <option key={kind} value={kind}>{sourceTypeLabels[kind]}</option>)}</select>
        <input className={inputClass} name="author" placeholder="Penulis/narasumber" />
        <input className={inputClass} name="publisher" placeholder="Penerbit atau tempat penyimpanan" />
        <input className={inputClass} name="year" type="number" placeholder="Tahun terbit" />
        <input className={inputClass} name="url" type="url" placeholder="Tautan rujukan (bila ada)" />
        <textarea className={`${inputClass} sm:col-span-2`} name="description" placeholder="Dari mana cerita ini berasal? Tambahkan konteks bila tahu." />
        <button disabled={busy} className={buttonClass}>Simpan rujukan</button>
      </form>
      <ul className="mt-4 max-h-52 overflow-y-auto text-sm">{sources.map((source) => <li key={source.id} className="flex items-center justify-between border-t py-2"><span>{source.title} · {statusLabels[source.verification_status] ?? source.verification_status}</span><select aria-label={`Status rujukan ${source.title}`} defaultValue={source.verification_status} className="rounded border p-1" onChange={(event) => void write(() => supabase.from("clan_sources").update({ verification_status: event.target.value }).eq("id", source.id))}>{[{ id: "unreviewed", label: "Belum ditinjau" }, { id: "reviewed", label: "Sudah ditinjau" }, { id: "rejected", label: "Ditolak" }].map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select></li>)}</ul>
    </section>

    <section className="rounded-xl border p-5"><h2 className="text-xl font-semibold">Orang dan leluhur</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); void write(() => supabase.from("tarombo_people").insert({ display_name: value(data, "name"), clan_id: optional(data, "clan"), source_id: optional(data, "source"), source_locator: optional(data, "locator"), provenance_note: optional(data, "provenance"), certainty: value(data, "certainty"), created_by: adminId }), form); }}>
        <input className={inputClass} name="name" placeholder="Nama orang atau leluhur" required />
        <select className={inputClass} name="clan"><option value="">Marga tidak dinyatakan</option>{clans.map((clan) => <option key={clan.id} value={clan.id}>{clan.name}</option>)}</select>
        <select className={inputClass} name="source"><option value="">Tanpa sumber tertaut</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select>
        <select className={inputClass} name="certainty" aria-label="Seberapa kuat keterangan ini?">{["unknown", "low", "medium", "high"].map((certainty) => <option key={certainty} value={certainty}>{certaintyLabels[certainty]}</option>)}</select>
        <input className={inputClass} name="locator" placeholder="Halaman atau bagian sumber (opsional)" />
        <textarea className={`${inputClass} sm:col-span-2`} name="provenance" placeholder="Konteks atau asal informasi (opsional)" />
        <button disabled={busy} className={buttonClass}>Simpan nama</button>
      </form>
      <ul className="mt-4 max-h-40 overflow-y-auto text-sm">{people.map((person) => <li key={person.id} className="flex items-center justify-between border-t py-2"><span>{person.display_name} · {statusLabels[person.verification_status] ?? person.verification_status}</span><select aria-label={`Catatan tentang ${person.display_name}`} defaultValue={person.verification_status} className="rounded border p-1" onChange={(event) => void write(() => supabase.from("tarombo_people").update({ verification_status: event.target.value, reviewed_by: adminId, reviewed_at: new Date().toISOString() }).eq("id", person.id))}>{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></li>)}</ul>
    </section>

    <section className="rounded-xl border p-5"><h2 className="text-xl font-semibold">Cerita dan pengetahuan</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); void write(() => supabase.from("kb_entries").insert({ title: optional(data, "title"), notes: optional(data, "notes"), topic: value(data, "topic"), content: value(data, "content"), ethnic_group_id: optional(data, "group"), subject_person_id: optional(data, "subject_person"), object_person_id: optional(data, "object_person"), subject_clan_id: optional(data, "subject_clan"), object_clan_id: optional(data, "object_clan"), relationship_label: optional(data, "relationship"), generation_number: optional(data, "generation") ? Number(value(data, "generation")) : null, version_label: value(data, "version") || "unspecified", variant_group_key: optional(data, "variant"), source_id: optional(data, "source"), source_locator: optional(data, "locator"), provenance_note: optional(data, "provenance"), certainty: value(data, "certainty"), is_public: data.get("is_public") === "on", created_by: adminId }), form); }}>
        <select className={inputClass} name="topic" aria-label="Topik cerita">{topics.map((topic) => <option key={topic} value={topic}>{topicLabels[topic]}</option>)}</select>
        <input className={inputClass} name="title" placeholder="Judul cerita (boleh dikosongkan)" />
        <textarea className={inputClass} name="content" placeholder="Tuliskan cerita atau pengetahuan di sini" required />
        <textarea className={inputClass} name="notes" placeholder="Catatan tambahan (opsional)" />
        <select className={inputClass} name="group"><option value="">Untuk semua puak / belum diketahui</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select>
        <select className={inputClass} name="subject_person"><option value="">Orang terkait (opsional)</option>{people.map((person) => <option key={person.id} value={person.id}>{person.display_name}</option>)}</select>
        <select className={inputClass} name="subject_clan"><option value="">Marga terkait (opsional)</option>{clans.map((clan) => <option key={clan.id} value={clan.id}>{clan.name}</option>)}</select>
        <select className={inputClass} name="object_person"><option value="">Orang terkait (bila ada)</option>{people.map((person) => <option key={person.id} value={person.id}>{person.display_name}</option>)}</select>
        <select className={inputClass} name="object_clan"><option value="">Marga lain yang disebut (bila ada)</option>{clans.map((clan) => <option key={clan.id} value={clan.id}>{clan.name}</option>)}</select>
        <input className={inputClass} name="relationship" placeholder="Hubungan yang diceritakan (bila ada)" />
        <input className={inputClass} name="generation" type="number" min="1" placeholder="Urutan generasi (bila disebut)" />
        <input className={inputClass} name="version" placeholder="Nama atau keterangan versi" defaultValue="unspecified" />
        <input className={inputClass} name="variant" placeholder="Tandai cerita yang punya versi lain" />
        <select className={inputClass} name="certainty" aria-label="Seberapa kuat keterangan ini?">{["unknown", "low", "medium", "high"].map((certainty) => <option key={certainty} value={certainty}>{certaintyLabels[certainty]}</option>)}</select>
        <select className={inputClass} name="source"><option value="">Tanpa sumber tertaut</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select>
        <input className={inputClass} name="locator" placeholder="Halaman atau bagian sumber (opsional)" />
        <textarea className={`${inputClass} sm:col-span-2`} name="provenance" placeholder="Konteks atau asal informasi (opsional)" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_public" defaultChecked /> Tampilkan agar bisa dibaca pengunjung</label>
        <button disabled={busy} className={buttonClass}>Simpan entri</button>
      </form>
      <ul className="mt-4 max-h-60 overflow-y-auto text-sm">{entries.map((entry) => <li key={entry.id} className="flex items-center justify-between gap-3 border-t py-2"><span>{entry.content} · {topicLabels[entry.topic] ?? entry.topic} · versi {entry.version_label} · {statusLabels[entry.verification_status] ?? entry.verification_status}</span><select aria-label={`Catatan peninjauan ${entry.title || entry.id}`} defaultValue={entry.verification_status} className="rounded border p-1" onChange={(event) => void write(() => supabase.from("kb_entries").update({ verification_status: event.target.value, reviewed_by: adminId, reviewed_at: new Date().toISOString() }).eq("id", entry.id))}>{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></li>)}</ul>
      <div className="mt-5 border-t pt-4"><h3 className="font-semibold">Ubah catatan</h3><label className="mt-2 block text-sm" htmlFor="edit-entry">Pilih cerita</label><select id="edit-entry" className={inputClass} value={editingId} onChange={(event) => setEditingId(event.target.value)}><option value="">Pilih cerita yang ingin diubah</option>{entries.map((entry) => <option key={entry.id} value={entry.id}>{entry.title || entry.content.slice(0, 80)}</option>)}</select>{editingEntry && <form key={editingEntry.id} className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); void write(() => supabase.from("kb_entries").update({ title: optional(data, "title"), content: value(data, "content"), notes: optional(data, "notes"), topic: value(data, "topic"), version_label: value(data, "version") || "unspecified", is_public: data.get("is_public") === "on" }).eq("id", editingEntry.id), form); }}><input className={inputClass} name="title" defaultValue={editingEntry.title || ""} placeholder="Judul" /><select className={inputClass} name="topic" defaultValue={editingEntry.topic}>{topics.map((topic) => <option key={topic} value={topic}>{topicLabels[topic]}</option>)}</select><textarea className={`${inputClass} sm:col-span-2`} name="content" defaultValue={editingEntry.content} required /><textarea className={`${inputClass} sm:col-span-2`} name="notes" defaultValue={editingEntry.notes || ""} placeholder="Catatan tambahan" /><input className={inputClass} name="version" defaultValue={editingEntry.version_label} placeholder="Keterangan versi" /><label className="flex items-center gap-2 text-sm"><input name="is_public" type="checkbox" defaultChecked={editingEntry.is_public} /> Tampilkan agar bisa dibaca pengunjung</label><button className={buttonClass} disabled={busy}>Simpan perubahan</button></form>}</div>
    </section>

    <section className="rounded-xl border p-5"><h2 className="text-xl font-semibold">Tambahkan rujukan ke cerita</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); void write(() => supabase.from("kb_entry_sources").insert({ entry_id: value(data, "entry"), source_id: value(data, "source"), source_locator: optional(data, "locator"), provenance_note: optional(data, "provenance"), stance: value(data, "stance"), created_by: adminId }), form); }}>
        <select className={inputClass} name="entry" required><option value="">Pilih entri</option>{entries.map((entry) => <option key={entry.id} value={entry.id}>{entry.content.slice(0, 100)}</option>)}</select>
        <select className={inputClass} name="source" required><option value="">Pilih sumber</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select>
        <select className={inputClass} name="stance">{["supports", "conflicts", "context"].map((stance) => <option key={stance} value={stance}>{stanceLabels[stance]}</option>)}</select>
        <input className={inputClass} name="locator" placeholder="Lokasi dalam sumber (opsional)" />
        <textarea className={`${inputClass} sm:col-span-2`} name="provenance" placeholder="Hubungan sumber dengan entri (opsional)" />
        <button disabled={busy} className={buttonClass}>Hubungkan sumber ke entri</button>
      </form>
    </section>
  </main>;
}
