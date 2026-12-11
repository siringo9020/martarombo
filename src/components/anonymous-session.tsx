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
          if (!existingGroup) throw new Error("Kelompok marga tidak ditemukan.");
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
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menghubungkan ke server."
      );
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
        throw new Error("Identitas pengunjung belum berhasil dibuat.");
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
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Gagal membuat identitas pengunjung."
      );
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
            <p className="hero-overline">RUANG PERCAKAPAN BATAK</p>
            <h1>Martarombo <em>Online</em></h1>
            <p className="hero-lead">Terhubung, berbincang, dan mengenal sesama orang Batak dalam satu ruang percakapan yang lebih dekat dengan akar budaya.</p>
            <a className="hero-action" href="#komunitas">Lihat ruang percakapan <span aria-hidden="true">↗</span></a>
            <div className="hero-benefits" aria-label="Manfaat Martarombo">
              <span><b aria-hidden="true">♧</b>Berbincang<br />sesama Batak</span>
              <span><b aria-hidden="true">◇</b>Mengenal marga<br />dan tarombo</span>
              <span><b aria-hidden="true">▤</b>Memperdalam<br />budaya dan adat</span>
            </div>
          </div>
          <section className="join-card" aria-label="Form masuk Martarombo">
            <span className="card-ornament" aria-hidden="true">◇</span>
            <p className="eyebrow">MULAI PERCAKAPAN</p>
            <h2>Mulai Sekarang di Martarombo</h2>
            <p className="join-intro">Pilih identitas Batak Anda untuk langsung bergabung dalam percakapan. Tidak perlu membuat akun.</p>
            {status === "loading" && <div className="form-state" role="status"><span className="spinner" /> Menyiapkan sesi pengunjung...</div>}
            {status === "assigning" && <div className="form-state" role="status"><span className="spinner" /> Membentuk identitas sementara...</div>}
            {status === "error" && <div className="form-state error-state" role="alert"><strong>Koneksi belum berhasil.</strong><p>{errorMessage}</p><button className="button button-primary" onClick={handleRetry}>Coba lagi</button></div>}
            {status === "choose" && (ethnicGroups.length ? <form onSubmit={(event) => { event.preventDefault(); void handleSelectClan(); }} className="join-form">
              <fieldset className="gender-field"><legend>Jenis kelamin</legend><div className="gender-options">
                <label className={selectedGender === "pria" ? "gender-choice selected" : "gender-choice"}><input type="radio" name="gender" value="pria" checked={selectedGender === "pria"} onChange={() => setSelectedGender("pria")} required />♂ <span>Laki-laki</span></label>
                <label className={selectedGender === "wanita" ? "gender-choice selected" : "gender-choice"}><input type="radio" name="gender" value="wanita" checked={selectedGender === "wanita"} onChange={() => setSelectedGender("wanita")} required />♀ <span>Perempuan</span></label>
              </div></fieldset>
              <label className="field-label" htmlFor="ethnic-group">Kelompok Batak (Puak)</label>
              <select id="ethnic-group" value={selectedGroupId} onChange={(event) => { setSelectedGroupId(event.target.value); setSelectedClanId(""); }} required>{ethnicGroups.map((group) => <option value={group.id} key={group.id}>{group.name}</option>)}</select>
              <label className="field-label" htmlFor="clan">Marga</label>
              <select id="clan" value={selectedClanId} onChange={(event) => setSelectedClanId(event.target.value)} required><option value="">Pilih marga</option>{visibleClans.map((clan) => <option key={clan.id} value={clan.id}>{clan.name}</option>)}</select>
              <button className="button button-primary join-submit" disabled={!selectedGender || !selectedClanId}>Masuk dan Mulai Percakapan <span aria-hidden="true">➜</span></button>
              {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
            </form> : <p className="form-state">Katalog belum dapat dimuat. Coba kembali nanti.</p>)}
            {status === "ready" && identity && <div className="identity-card"><p><i className="online-dot" /> Identitas sementara aktif</p><strong>{identity.clanName}{identity.publicNumber}</strong><small>{identity.groupName} · {identity.gender === "pria" ? "Laki-laki" : "Perempuan"}</small><a className="button button-primary" href="#komunitas">Lihat anggota online <span aria-hidden="true">➜</span></a><small>Berlaku 24 jam sejak aktivitas terakhir.</small></div>}
          </section>
        </div>
      </section>

      <section className="community-section" id="komunitas" aria-labelledby="community-title">
        <div className="community-topline"><p className="eyebrow">KOMUNITAS MARTAROMBO</p><h2 id="community-title">Ruang Percakapan Orang Batak</h2><p>Temukan anggota yang sedang online dan mulai percakapan setelah memilih identitas.</p></div>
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
              <div className="live-workspace"><LiveOnlinePreview /><section className="chat-pane preview-pane"><div className="chat-pane-header"><span className="preview-symbol" aria-hidden="true">✦</span><div><h3>Ruang percakapan</h3><p>Tempat cerita dimulai</p></div></div><div className="chat-preview-body"><span className="preview-label">CONTOH TAMPILAN · BUKAN PERCAKAPAN AKTIF</span><div className="preview-bubble">Horas! Di sini kamu bisa berbincang dengan anggota yang sedang online, membahas marga, atau bertukar cerita tentang budaya Batak.</div><p>Pesan sesungguhnya hanya terlihat oleh peserta percakapan selama sesi aktif.</p></div><div className="preview-input">Pilih puak dan marga di atas untuk mulai mengetik pesan <span>➜</span></div></section></div>}
          </div>
          <aside className="knowledge-rail"><div className="knowledge-art" aria-hidden="true"><span>◇</span></div><div className="knowledge-rail-inner"><p className="eyebrow">PENGETAHUAN BATAK</p><h2>Kenali Lebih Dalam Budaya Batak</h2><p>Pelajari marga, tarombo, partuturan, Dalihan Na Tolu, adat, dan pengetahuan Batak lainnya.</p>{knowledge.length ? <ul>{knowledge.slice(0, 3).map((entry) => <li key={entry.id}><Link href={"/pengetahuan/" + (entry.entry_key ?? entry.id)}>{entry.title || entry.topic} <span aria-hidden="true">↗</span></Link></li>)}</ul> : <p className="muted">Materi sedang dikembangkan.</p>}<Link className="button button-outline" href="/pengetahuan">Jelajahi Pengetahuan <span aria-hidden="true">→</span></Link></div><div className="rail-pattern" aria-hidden="true" /></aside>
        </div>
      </section>
    </>
  );
}
