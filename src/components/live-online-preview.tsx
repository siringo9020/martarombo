"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Member = { identity: string; clanName: string; groupName: string; gender: "pria" | "wanita"; kind: string };

export default function LiveOnlinePreview() {
  const [people, setPeople] = useState<Member[]>([]);
  const [status, setStatus] = useState("Sebentar, kami lihat siapa yang sedang hadir...");
  useEffect(() => {
    const db = createClient();
    const channel = db.channel("martarombo:online", { config: { private: true } });
    const sync = () => {
      const state = channel.presenceState<Member>();
      const unique = new Map<string, Member>();
      for (const entries of Object.values(state)) for (const item of entries) {
        if (item.kind === "human" && typeof item.identity === "string") unique.set(item.identity, item);
      }
      setPeople([...unique.values()].sort((a, b) => a.identity.localeCompare(b.identity)));
    };
    channel.on("presence", { event: "sync" }, sync).on("presence", { event: "join" }, sync).on("presence", { event: "leave" }, sync);
    channel.subscribe((state) => setStatus(state === "SUBSCRIBED" ? "Daftar diperbarui langsung" : state === "CHANNEL_ERROR" || state === "TIMED_OUT" ? "Daftar belum tersambung. Coba muat ulang halaman." : "Sebentar, kami lihat siapa yang sedang hadir..."));
    return () => { void db.removeChannel(channel); };
  }, []);
  return <section className="online-pane" aria-live="polite"><div className="pane-heading"><div><span className="eyebrow">KOMUNITAS LANGSUNG</span><h2>Anggota Online <span>({people.length})</span></h2></div><span className="live-indicator" title={status} /></div>
    <p className="pane-caption">{status}</p>
    {people.length ? <ul className="member-list">{people.slice(0, 24).map((item) => <li className="member-row" key={item.identity}><span className="member-avatar" aria-label={item.gender === "pria" ? "Laki-laki" : "Perempuan"}>{item.gender === "pria" ? "♂" : "♀"}</span><span className="member-text"><strong>{item.identity}</strong><small><i className="online-dot" /> {item.groupName} · {item.clanName}</small></span></li>)}</ul> : <div className="list-empty"><strong>Belum ada anggota yang sedang online.</strong><p>Yuk, bergabung dan jadi yang pertama menyapa. Setelah masuk, dua kawan semarga juga siap diajak berbincang.</p></div>}
  </section>;
}
