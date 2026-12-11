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
        if (active) { setNotice("Buka halaman utama untuk membentuk sesi pengunjung terlebih dahulu."); setLoading(false); }
        return;
      }
      const userId = session.session.user.id;
      const { data, error } = await supabase.from("kb_admins").select("user_id").eq("user_id", userId).maybeSingle();
      if (!active) return;
      if (error) setNotice(error.message);
      else if (!data) setNotice("Akses kurator Tarombo Knowledge Base belum diberikan untuk sesi ini.");
      else {
        setAdminId(userId);
        try { await refresh(); } catch (loadError) { setNotice(loadError instanceof Error ? loadError.message : "Data tidak dapat dimuat."); }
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
      setNotice("Perubahan tersimpan. Status editorial tidak membatasi penggunaan pengetahuan.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Perubahan gagal disimpan.");
    } finally { setBusy(false); }
  }

  const value = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
  const optional = (data: FormData, key: string) => value(data, key) || null;
  const editingEntry = entries.find((entry) => entry.id === editingId);

  if (loading) return <main className="page-shell">Memeriksa akses kurator...</main>;
  if (!adminId) return <main className="page-shell"><div className="prose-card"><h1 className="text-2xl font-bold text-[#790d16]">Pengelolaan pengetahuan</h1><p className="mt-4">{notice}</p></div></main>;

  return <main className="page-shell admin-page space-y-8">
    <header className="page-hero"><span className="eyebrow">PENGELOLAAN PENGETAHUAN</span><h1>Tarombo Knowledge Base</h1><p>Tambahkan wawasan budaya dan tarombo. Sumber, lokasi rujukan, provenance, dan tingkat kepastian membantu memberi konteks bila tersedia. Berbagai versi dapat disimpan berdampingan.</p></header>
    {notice && <p role="status" className="rounded bg-amber-50 p-3 text-sm">{notice}</p>}

    <section className="rounded-xl border p-5"><h2 className="text-xl font-semibold">Sumber</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const url = optional(data, "url"); if (url && sources.some((source) => source.source_url === url)) { setNotice("URL sumber sudah ada; pilih sumber yang tersedia."); return; } void write(() => supabase.from("clan_sources").insert({ title: value(data, "title"), author: optional(data, "author"), publisher: optional(data, "publisher"), publication_year: optional(data, "year") ? Number(value(data, "year")) : null, source_type: value(data, "type"), source_url: url, description: optional(data, "description"), verification_status: "unreviewed", is_published: false }), form); }}>
        <input className={inputClass} name="title" placeholder="Judul sumber" required />
        <select className={inputClass} name="type">{["book", "manuscript", "archive", "academic", "oral_history", "website", "other"].map((kind) => <option key={kind}>{kind}</option>)}</select>
        <input className={inputClass} name="author" placeholder="Penulis/narasumber" />
        <input className={inputClass} name="publisher" placeholder="Penerbit/arsip" />
        <input className={inputClass} name="year" type="number" placeholder="Tahun terbit" />
        <input className={inputClass} name="url" type="url" placeholder="URL sumber (bila ada)" />
        <textarea className={`${inputClass} sm:col-span-2`} name="description" placeholder="Keterangan asal dan konteks sumber" />
        <button disabled={busy} className={buttonClass}>Simpan sumber sebagai unreviewed</button>
      </form>
      <ul className="mt-4 max-h-52 overflow-y-auto text-sm">{sources.map((source) => <li key={source.id} className="flex items-center justify-between border-t py-2"><span>{source.title} · {source.verification_status}</span><select aria-label={`Status sumber ${source.title}`} defaultValue={source.verification_status} className="rounded border p-1" onChange={(event) => void write(() => supabase.from("clan_sources").update({ verification_status: event.target.value }).eq("id", source.id))}>{["unreviewed", "reviewed", "rejected"].map((status) => <option key={status}>{status}</option>)}</select></li>)}</ul>
    </section>

    <section className="rounded-xl border p-5"><h2 className="text-xl font-semibold">Orang dan leluhur</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); void write(() => supabase.from("tarombo_people").insert({ display_name: value(data, "name"), clan_id: optional(data, "clan"), source_id: optional(data, "source"), source_locator: optional(data, "locator"), provenance_note: optional(data, "provenance"), certainty: value(data, "certainty"), created_by: adminId }), form); }}>
        <input className={inputClass} name="name" placeholder="Nama orang atau leluhur" required />
        <select className={inputClass} name="clan"><option value="">Marga tidak dinyatakan</option>{clans.map((clan) => <option key={clan.id} value={clan.id}>{clan.name}</option>)}</select>
        <select className={inputClass} name="source"><option value="">Tanpa sumber tertaut</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select>
        <select className={inputClass} name="certainty" aria-label="Tingkat kepastian orang">{["unknown", "low", "medium", "high"].map((certainty) => <option key={certainty}>{certainty}</option>)}</select>
        <input className={inputClass} name="locator" placeholder="Halaman atau bagian sumber (opsional)" />
        <textarea className={`${inputClass} sm:col-span-2`} name="provenance" placeholder="Konteks atau asal informasi (opsional)" />
        <button disabled={busy} className={buttonClass}>Simpan orang</button>
      </form>
      <ul className="mt-4 max-h-40 overflow-y-auto text-sm">{people.map((person) => <li key={person.id} className="flex items-center justify-between border-t py-2"><span>{person.display_name} · {person.verification_status}</span><select aria-label={`Status ${person.display_name}`} defaultValue={person.verification_status} className="rounded border p-1" onChange={(event) => void write(() => supabase.from("tarombo_people").update({ verification_status: event.target.value, reviewed_by: adminId, reviewed_at: new Date().toISOString() }).eq("id", person.id))}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></li>)}</ul>
    </section>

    <section className="rounded-xl border p-5"><h2 className="text-xl font-semibold">Entri pengetahuan</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); void write(() => supabase.from("kb_entries").insert({ title: optional(data, "title"), notes: optional(data, "notes"), topic: value(data, "topic"), content: value(data, "content"), ethnic_group_id: optional(data, "group"), subject_person_id: optional(data, "subject_person"), object_person_id: optional(data, "object_person"), subject_clan_id: optional(data, "subject_clan"), object_clan_id: optional(data, "object_clan"), relationship_label: optional(data, "relationship"), generation_number: optional(data, "generation") ? Number(value(data, "generation")) : null, version_label: value(data, "version") || "unspecified", variant_group_key: optional(data, "variant"), source_id: optional(data, "source"), source_locator: optional(data, "locator"), provenance_note: optional(data, "provenance"), certainty: value(data, "certainty"), is_public: data.get("is_public") === "on", created_by: adminId }), form); }}>
        <select className={inputClass} name="topic" aria-label="Topik pengetahuan">{topics.map((topic) => <option key={topic}>{topic}</option>)}</select>
        <input className={inputClass} name="title" placeholder="Judul (opsional)" />
        <textarea className={inputClass} name="content" placeholder="Isi pengetahuan atau versi cerita" required />
        <textarea className={inputClass} name="notes" placeholder="Catatan tambahan (opsional)" />
        <select className={inputClass} name="group"><option value="">Berlaku lintas puak / puak tidak diketahui</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select>
        <select className={inputClass} name="subject_person"><option value="">Orang terkait (opsional)</option>{people.map((person) => <option key={person.id} value={person.id}>{person.display_name}</option>)}</select>
        <select className={inputClass} name="subject_clan"><option value="">Marga terkait (opsional)</option>{clans.map((clan) => <option key={clan.id} value={clan.id}>{clan.name}</option>)}</select>
        <select className={inputClass} name="object_person"><option value="">Objek: bukan orang</option>{people.map((person) => <option key={person.id} value={person.id}>{person.display_name}</option>)}</select>
        <select className={inputClass} name="object_clan"><option value="">Objek: bukan marga</option>{clans.map((clan) => <option key={clan.id} value={clan.id}>{clan.name}</option>)}</select>
        <input className={inputClass} name="relationship" placeholder="Jenis hubungan, jika relevan" />
        <input className={inputClass} name="generation" type="number" min="1" placeholder="Nomor generasi, jika dinyatakan" />
        <input className={inputClass} name="version" placeholder="Label versi tarombo" defaultValue="unspecified" />
        <input className={inputClass} name="variant" placeholder="Kunci kelompok versi berbeda" />
        <select className={inputClass} name="certainty" aria-label="Tingkat kepastian klaim">{["unknown", "low", "medium", "high"].map((certainty) => <option key={certainty}>{certainty}</option>)}</select>
        <select className={inputClass} name="source"><option value="">Tanpa sumber tertaut</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select>
        <input className={inputClass} name="locator" placeholder="Halaman atau bagian sumber (opsional)" />
        <textarea className={`${inputClass} sm:col-span-2`} name="provenance" placeholder="Konteks atau asal informasi (opsional)" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_public" defaultChecked /> Tampilkan di halaman pengetahuan publik</label>
        <button disabled={busy} className={buttonClass}>Simpan entri</button>
      </form>
      <ul className="mt-4 max-h-60 overflow-y-auto text-sm">{entries.map((entry) => <li key={entry.id} className="flex items-center justify-between gap-3 border-t py-2"><span>{entry.content} · {entry.topic} · versi {entry.version_label} · {entry.verification_status}</span><select aria-label={`Status editorial ${entry.id}`} defaultValue={entry.verification_status} className="rounded border p-1" onChange={(event) => void write(() => supabase.from("kb_entries").update({ verification_status: event.target.value, reviewed_by: adminId, reviewed_at: new Date().toISOString() }).eq("id", entry.id))}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></li>)}</ul>
      <div className="mt-5 border-t pt-4"><h3 className="font-semibold">Edit pengetahuan</h3><label className="mt-2 block text-sm" htmlFor="edit-entry">Pilih entri</label><select id="edit-entry" className={inputClass} value={editingId} onChange={(event) => setEditingId(event.target.value)}><option value="">Pilih entri untuk diedit</option>{entries.map((entry) => <option key={entry.id} value={entry.id}>{entry.title || entry.content.slice(0, 80)}</option>)}</select>{editingEntry && <form key={editingEntry.id} className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); void write(() => supabase.from("kb_entries").update({ title: optional(data, "title"), content: value(data, "content"), notes: optional(data, "notes"), topic: value(data, "topic"), version_label: value(data, "version") || "unspecified", is_public: data.get("is_public") === "on" }).eq("id", editingEntry.id), form); }}><input className={inputClass} name="title" defaultValue={editingEntry.title || ""} placeholder="Judul" /><select className={inputClass} name="topic" defaultValue={editingEntry.topic}>{topics.map((topic) => <option key={topic}>{topic}</option>)}</select><textarea className={`${inputClass} sm:col-span-2`} name="content" defaultValue={editingEntry.content} required /><textarea className={`${inputClass} sm:col-span-2`} name="notes" defaultValue={editingEntry.notes || ""} placeholder="Catatan tambahan" /><input className={inputClass} name="version" defaultValue={editingEntry.version_label} placeholder="Label versi" /><label className="flex items-center gap-2 text-sm"><input name="is_public" type="checkbox" defaultChecked={editingEntry.is_public} /> Tampilkan di halaman publik</label><button className={buttonClass} disabled={busy}>Simpan perubahan</button></form>}</div>
    </section>

    <section className="rounded-xl border p-5"><h2 className="text-xl font-semibold">Sumber tambahan untuk entri</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); void write(() => supabase.from("kb_entry_sources").insert({ entry_id: value(data, "entry"), source_id: value(data, "source"), source_locator: optional(data, "locator"), provenance_note: optional(data, "provenance"), stance: value(data, "stance"), created_by: adminId }), form); }}>
        <select className={inputClass} name="entry" required><option value="">Pilih entri</option>{entries.map((entry) => <option key={entry.id} value={entry.id}>{entry.content.slice(0, 100)}</option>)}</select>
        <select className={inputClass} name="source" required><option value="">Pilih sumber</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select>
        <select className={inputClass} name="stance">{["supports", "conflicts", "context"].map((stance) => <option key={stance}>{stance}</option>)}</select>
        <input className={inputClass} name="locator" placeholder="Lokasi dalam sumber (opsional)" />
        <textarea className={`${inputClass} sm:col-span-2`} name="provenance" placeholder="Hubungan sumber dengan entri (opsional)" />
        <button disabled={busy} className={buttonClass}>Hubungkan sumber ke entri</button>
      </form>
    </section>
  </main>;
}
