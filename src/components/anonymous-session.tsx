"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import OnlineVisitors from "@/components/online-visitors";
import LiveOnlinePreview from "@/components/live-online-preview";
import { Brand } from "@/components/site-shell";
import type { Knowledge } from "@/lib/site-data";

type SessionStatus = "loading" | "error" | "choose" | "assigning" | "ready";

type Clan = {
  id: string;
  name: string;
  ethnic_group_id: string;
};

type EthnicGroup = {
  id: string;
  code: string;
  name: string;
};

type Identity = {
  clanId: string;
  clanName: string;
  groupId: string;
  groupName: string;
  publicNumber: number;
  gender: "pria" | "wanita";
  expiresAt: string;
};

export default function AnonymousSession({ knowledge }: { knowledge: Knowledge[] }) {
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [clans, setClans] = useState<Clan[]>([]);
  const [ethnicGroups, setEthnicGroups] = useState<EthnicGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [selectedClanId, setSelectedClanId] = useState("");
  const [selectedGender, setSelectedGender] = useState<"" | "pria" | "wanita">("");
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [anonymousUserId, setAnonymousUserId] = useState("");
  const initializationRef = useRef<Promise<void> | null>(null);

  const initializeSession = useCallback(async () => {
    try {
      const supabase = createClient();

      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      let user = sessionData.session?.user;

      if (!user) {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
        if (!data.user || !data.session) {
          throw new Error("Sesi pengunjung gagal dibuat.");
        }
        user = data.user;
      }
      setAnonymousUserId(user.id);

      const { data: groupData, error: groupError } = await supabase
        .from("ethnic_groups")
        .select("id, code, name")
        .eq("is_active", true)
        .order("name");

      if (groupError) throw groupError;

      const availableGroups = (groupData ?? []) as EthnicGroup[];
      setEthnicGroups(availableGroups);
      setSelectedGroupId(
        availableGroups.find((group) => group.code === "batak_toba")?.id ??
          availableGroups[0]?.id ??
          ""
      );

      const { data: clanData, error: clanError } = await supabase
        .from("clans")
        .select("id, name, ethnic_group_id")
        .eq("is_active", true)
        .order("name");

      if (clanError) throw clanError;

      const availableClans = (clanData ?? []) as Clan[];
      setClans(availableClans);

      const { data: profile, error: profileError } = await supabase
        .from("visitor_profiles")
        .select("clan_id, public_number, expires_at, gender")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile && new Date(profile.expires_at).getTime() > Date.now()) {
        const existingClan = availableClans.find(
          (clan) => clan.id === profile.clan_id
        );

        if (existingClan) {
          const existingGroup = availableGroups.find(
            (group) => group.id === existingClan.ethnic_group_id
          );
          if (!existingGroup) throw new Error("Puak untuk marga ini belum tersedia.");
          setSelectedGroupId(existingClan.ethnic_group_id);
          setSelectedClanId(existingClan.id);
          if (profile.gender === "pria" || profile.gender === "wanita") {
            setSelectedGender(profile.gender);
          }
          if (!profile.gender) {
            setStatus("choose");
            return;
          }
          setIdentity({
            clanId: existingClan.id,
            clanName: existingClan.name,
            groupId: existingGroup.id,
            groupName: existingGroup.name,
            publicNumber: profile.public_number,
            gender: profile.gender,
            expiresAt: profile.expires_at,
          });
          setStatus("ready");
          return;
        }
      }

      setStatus("choose");
    } catch {
      setErrorMessage("Koneksi belum siap. Periksa internetmu, lalu coba lagi.");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!initializationRef.current) {
      initializationRef.current = initializeSession();
    }
  }, [initializeSession]);

  const identityClanId = identity?.clanId;
  const visibleClans = clans.filter(
    (clan) => clan.ethnic_group_id === selectedGroupId
  );

  useEffect(() => {
    if (!identityClanId) return;

    const supabase = createClient();
    let lastActivity = Date.now();
    let lastRefresh = Date.now();
    let refreshing = false;

    const markActivity = () => {
      lastActivity = Date.now();
    };

    const refreshInterval = window.setInterval(async () => {
      const now = Date.now();
      const fiveMinutes = 5 * 60 * 1000;

      if (
        now - lastActivity >= fiveMinutes ||
        now - lastRefresh < fiveMinutes ||
        refreshing
      ) {
        return;
      }

      refreshing = true;

      try {
        const { data, error } = await supabase.rpc(
          "select_clan_and_assign_identity",
          { p_clan_id: identityClanId, p_gender: identity.gender }
        );

        if (error) throw error;

        const allocation = Array.isArray(data) ? data[0] : data;

        if (allocation?.expires_at) {
          setIdentity((current) =>
            current
              ? { ...current, expiresAt: allocation.expires_at }
              : current
          );
          lastRefresh = Date.now();
        }
      } catch (error) {
        console.error("Gagal memperbarui masa aktif identitas:", error);
      } finally {
        refreshing = false;
      }
    }, 60 * 1000);

    window.addEventListener("pointerdown", markActivity);
    window.addEventListener("keydown", markActivity);
    window.addEventListener("touchstart", markActivity);
    window.addEventListener("scroll", markActivity);

    return () => {
      window.clearInterval(refreshInterval);
      window.removeEventListener("pointerdown", markActivity);
      window.removeEventListener("keydown", markActivity);
      window.removeEventListener("touchstart", markActivity);
      window.removeEventListener("scroll", markActivity);
    };
  }, [identityClanId, identity?.gender]);

  async function handleSelectClan() {
    if (!selectedClanId || !selectedGender) return;

    const selectedClan = clans.find((clan) => clan.id === selectedClanId);
    if (!selectedClan) return;
    const selectedGroup = ethnicGroups.find(
      (group) => group.id === selectedClan.ethnic_group_id
    );
    if (!selectedGroup) return;

    setStatus("assigning");
    setErrorMessage("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase.rpc(
        "select_clan_and_assign_identity",
        { p_clan_id: selectedClanId, p_gender: selectedGender }
      );

      if (error) throw error;

      const allocation = Array.isArray(data) ? data[0] : data;

      if (!allocation || typeof allocation.public_number !== "number") {
        throw new Error("Nama sapaanmu belum berhasil disiapkan.");
      }

      setIdentity({
        clanId: selectedClan.id,
        clanName: selectedClan.name,
        groupId: selectedGroup.id,
        groupName: selectedGroup.name,
        publicNumber: allocation.public_number,
        gender: allocation.gender,
        expiresAt: allocation.expires_at,
      });

      setStatus("ready");
    } catch {
      setErrorMessage("Belum berhasil masuk. Coba sekali lagi, ya.");
      setStatus("choose");
    }
  }

  function handleRetry() {
    setStatus("loading");
    setErrorMessage("");
    initializationRef.current = null;
    initializationRef.current = initializeSession();
  }

  return (
    <>
      <section className="home-hero" id="mulai">
        <Image src="/hero-lake.svg" alt="Ilustrasi Danau Toba, pegunungan, dan rumah adat Batak" fill priority sizes="100vw" className="hero-art" />
        <div className="hero-shade" />
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="hero-overline">TEMUKAN KAWAN, JALIN PERSAUDARAAN</p>
            <h1>Martarombo <em>Online</em></h1>
            <p className="hero-lead">Di sini, sesama orang Batak bisa saling menyapa, berbagi cerita, dan mengenal marga serta adat satu sama lain.</p>
            <a className="hero-action" href="#komunitas">Lihat siapa yang sedang menyapa <span aria-hidden="true">↗</span></a>
            <div className="hero-benefits" aria-label="Manfaat Martarombo">
              <span><b aria-hidden="true">♧</b>Ngobrol dengan<br />sesama Batak</span>
              <span><b aria-hidden="true">◇</b>Bercerita tentang<br />marga dan tarombo</span>
              <span><b aria-hidden="true">▤</b>Belajar adat<br />bersama</span>
            </div>
          </div>
          <section className="join-card" aria-label="Form masuk Martarombo">
            <span className="card-ornament" aria-hidden="true">◇</span>
            <p className="eyebrow">SAPA DULU, KENALAN KEMUDIAN</p>
            <h2>Mari berkenalan</h2>
            <p className="join-intro">Ceritakan sedikit tentang asalmu, lalu bergabung dengan obrolan yang sedang berlangsung.</p>
            {status === "loading" && <div className="form-state" role="status"><span className="spinner" /> Sebentar, kami siapkan ruangmu...</div>}
            {status === "assigning" && <div className="form-state" role="status"><span className="spinner" /> Menyiapkan nama sapaanmu...</div>}
            {status === "error" && <div className="form-state error-state" role="alert"><strong>Belum bisa bergabung.</strong><p>{errorMessage}</p><button className="button button-primary" onClick={handleRetry}>Coba lagi</button></div>}
            {status === "choose" && (ethnicGroups.length ? <form onSubmit={(event) => { event.preventDefault(); void handleSelectClan(); }} className="join-form">
              <fieldset className="gender-field"><legend>Kamu laki-laki atau perempuan?</legend><div className="gender-options">
                <label className={selectedGender === "pria" ? "gender-choice selected" : "gender-choice"}><input type="radio" name="gender" value="pria" checked={selectedGender === "pria"} onChange={() => setSelectedGender("pria")} required />♂ <span>Laki-laki</span></label>
                <label className={selectedGender === "wanita" ? "gender-choice selected" : "gender-choice"}><input type="radio" name="gender" value="wanita" checked={selectedGender === "wanita"} onChange={() => setSelectedGender("wanita")} required />♀ <span>Perempuan</span></label>
              </div></fieldset>
              <label className="field-label" htmlFor="ethnic-group">Dari puak mana?</label>
              <select id="ethnic-group" value={selectedGroupId} onChange={(event) => { setSelectedGroupId(event.target.value); setSelectedClanId(""); }} required>{ethnicGroups.map((group) => <option value={group.id} key={group.id}>{group.name}</option>)}</select>
              <label className="field-label" htmlFor="clan">Apa margamu?</label>
              <select id="clan" value={selectedClanId} onChange={(event) => setSelectedClanId(event.target.value)} required><option value="">Pilih margamu</option>{visibleClans.map((clan) => <option key={clan.id} value={clan.id}>{clan.name}</option>)}</select>
              <button className="button button-primary join-submit" disabled={!selectedGender || !selectedClanId}>Mari Bergabung <span aria-hidden="true">➜</span></button>
              {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
            </form> : <p className="form-state">Daftar puak dan marga belum terbuka. Coba lagi sebentar, ya.</p>)}
            {status === "ready" && identity && <div className="identity-card"><p><i className="online-dot" /> Kamu sudah bergabung</p><strong>{identity.clanName}{identity.publicNumber}</strong><small>{identity.groupName} · {identity.gender === "pria" ? "Laki-laki" : "Perempuan"}</small><a className="button button-primary" href="#komunitas">Sapa anggota online <span aria-hidden="true">➜</span></a><small>Nama sapaan ini berlaku 24 jam setelah aktivitas terakhir.</small></div>}
          </section>
        </div>
      </section>

      <section className="community-section" id="komunitas" aria-labelledby="community-title">
        <div className="community-topline"><p className="eyebrow">SAPAAN DARI SESAMA</p><h2 id="community-title">Ada kawan untuk diajak cerita</h2><p>Lihat siapa yang sedang online, lalu mulai dengan sapaan sederhana.</p></div>
        <div className="community-frame">
          <aside className="community-sidebar" aria-label="Jelajahi Martarombo">
            <Brand />
            <nav>
              <a className="sidebar-active" href="#komunitas">▣ <span>Ruang Percakapan</span></a>
              <Link href="/pengetahuan">▤ <span>Pengetahuan</span></Link>
              <Link href="/marga-tarombo">◇ <span>Marga & Tarombo</span></Link>
              <Link href="/puak/batak-toba">◈ <span>Enam Puak</span></Link>
              <Link href="/tentang">ⓘ <span>Tentang Martarombo</span></Link>
            </nav>
            <div className="sidebar-pattern" aria-hidden="true" />
          </aside>
          <div className="community-workspace">
            {status === "ready" && identity && anonymousUserId ? <OnlineVisitors userId={anonymousUserId} member={{ kind: "human", gender: identity.gender, identity: identity.clanName + identity.publicNumber, groupId: identity.groupId, groupName: identity.groupName, clanId: identity.clanId, clanName: identity.clanName }} /> :
              <div className="live-workspace"><LiveOnlinePreview /><section className="chat-pane preview-pane"><div className="chat-pane-header"><span className="preview-symbol" aria-hidden="true">✦</span><div><h3>Ruang percakapan</h3><p>Obrolan dimulai dari sini</p></div></div><div className="chat-preview-body"><span className="preview-label">CONTOH TAMPILAN · BUKAN PERCAKAPAN AKTIF</span><div className="preview-bubble">Horas! Senang rasanya bertemu di sini. Mau bercerita tentang marga, kampung halaman, atau hal lain yang sedang kamu pikirkan?</div><p>Contoh ini hanya gambaran. Pesan pribadi hanya terlihat oleh orang-orang yang sedang berbincang.</p></div><div className="preview-input">Setelah bergabung, sapaanmu bisa dimulai di sini <span>➜</span></div></section></div>}
          </div>
          <aside className="knowledge-rail"><div className="knowledge-art" aria-hidden="true"><span>◇</span></div><div className="knowledge-rail-inner"><p className="eyebrow">CERITA DAN WAWASAN</p><h2>Kenal Batak lewat cerita</h2><p>Baca yang sudah tercatat tentang marga, tarombo, partuturan, Dalihan Na Tolu, dan adat.</p>{knowledge.length ? <ul>{knowledge.slice(0, 3).map((entry) => <li key={entry.id}><Link href={"/pengetahuan/" + (entry.entry_key ?? entry.id)}>{entry.title || entry.topic} <span aria-hidden="true">↗</span></Link></li>)}</ul> : <p className="muted">Cerita dan bahan bacaan sedang disiapkan.</p>}<Link className="button button-outline" href="/pengetahuan">Baca Pengetahuan Batak <span aria-hidden="true">→</span></Link></div><div className="rail-pattern" aria-hidden="true" /></aside>
        </div>
      </section>
    </>
  );
}
