"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import DirectConversation, { type CallMedia, type CallSignal, type ChatMessage, type CommunicationPeer } from "@/components/direct-conversation";
import { virtualMembers } from "@/lib/ai/virtual-members";

type OnlineMember = CommunicationPeer;
type TrackedMember = OnlineMember;

type Props = {
  userId: string;
  member: Omit<OnlineMember, "userId">;
};

type ActiveConversation = {
  peer: CommunicationPeer;
  mode: "chat" | "outgoing" | "incoming";
  callId: string | null;
  mediaType: CallMedia | null;
  isChatInitiator: boolean;
  peerReady: boolean;
  initiate?: boolean;
};

type Invite = { peer: CommunicationPeer; callId: string; mediaType: CallMedia };
type SenderChannel = { channel: RealtimeChannel; ready: Promise<boolean> };

export default function OnlineVisitors({ userId, member }: Props) {
  const [members, setMembers] = useState<TrackedMember[]>([]);
  const [connection, setConnection] = useState("Sebentar, kami sambungkan ruang ini...");
  const [activeConversation, setActiveConversation] = useState<ActiveConversation | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<Invite | null>(null);
  const membersRef = useRef<TrackedMember[]>([]);
  const activeRef = useRef<ActiveConversation | null>(null);
  const signalHandler = useRef<((signal: CallSignal) => void) | null>(null);
  const sendersRef = useRef(new Map<string, SenderChannel>());
  const aiHistoryKey = `martarombo:ai-history:${userId}`;
  const [aiHistory, setAiHistory] = useState<Record<string, ChatMessage[]>>(() => {
    try {
      if (typeof window === "undefined") return {};
      const saved = window.sessionStorage.getItem(aiHistoryKey);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const restored: Record<string, ChatMessage[]> = {};
          for (const [peerId, messages] of Object.entries(parsed)) {
            if (Array.isArray(messages)) restored[peerId] = messages.filter((message): message is ChatMessage =>
              !!message && typeof message === "object" && typeof message.text === "string" && typeof message.senderId === "string" && typeof message.id === "string"
            ).slice(-200);
          }
          return restored;
        }
      }
    } catch { /* Browser storage may be unavailable. */ }
    return {};
  });
  const [groupFilter, setGroupFilter] = useState("all");
  const [memberSearch, setMemberSearch] = useState("");
  const lastActivity = useRef(0);
  const idleOpened = useRef(false);
  const { identity, gender, groupId, groupName, clanId, clanName } = member;
  const stableMember = useMemo(() => ({ kind: "human" as const, identity, gender, groupId, groupName, clanId, clanName }), [identity, gender, groupId, groupName, clanId, clanName]);
  const aiMembers = virtualMembers(stableMember);
  const onlinePeerIds = members.map((entry) => entry.userId).filter((id) => id !== userId);
  const onlinePeerKey = [...new Set(onlinePeerIds)].sort().join(",");

  const sendSignal = useCallback(
    async (targetId: string, event: string, payload: Record<string, unknown>) => {
      const sender = sendersRef.current.get(targetId);
      if (!sender || !await sender.ready) return false;
      const result = await sender.channel.send({ type: "broadcast", event, payload });
      if (result !== "ok") console.warn(`Realtime signaling broadcast failed: ${event} (${result}).`);
      return result === "ok";
    },
    []
  );

  const registerSignalHandler = useCallback(
    (handler: ((signal: CallSignal) => void) | null) => {
      signalHandler.current = handler;
    },
    []
  );

  useEffect(() => {
    const supabase = createClient();
    const senderChannels = sendersRef.current;
    const channels = [...new Set(onlinePeerKey ? onlinePeerKey.split(",") : [])].map((senderId) => {
      const channel = supabase.channel(`martarombo:inbox:${userId}:${senderId}`, {
        config: { private: true, broadcast: { self: false } },
      });

      channel.on("broadcast", { event: "call-invite" }, ({ payload }) => {
        if (payload?.toId !== userId || payload.fromId !== senderId || typeof payload.callId !== "string") return;
        const peer = membersRef.current.find((entry) => entry.userId === senderId);
        if (!peer) return;
        if (activeRef.current) {
          void sendSignal(peer.userId, "call-signal", {
            type: "busy",
            callId: payload.callId,
            fromId: userId,
            toId: peer.userId,
          });
          return;
        }
        setIncomingInvite({ peer, callId: payload.callId, mediaType: payload.mediaType === "audio" ? "audio" : "video" });
      });

      channel.on("broadcast", { event: "chat-invite" }, ({ payload }) => {
        if (payload?.toId !== userId || payload.fromId !== senderId) return;
        const peer = membersRef.current.find((entry) => entry.userId === senderId);
        if (!peer) return;
        setActiveConversation((current) => current ?? {
          peer,
          mode: "chat",
          callId: null,
          mediaType: null,
          isChatInitiator: false,
          peerReady: true,
        });
      });

      channel.on("broadcast", { event: "chat-ready" }, ({ payload }) => {
        if (payload?.toId !== userId || payload.fromId !== senderId) return;
        setActiveConversation((current) => current?.mode === "chat" && current.peer.userId === senderId
          ? { ...current, peerReady: true }
          : current);
      });

      channel.on("broadcast", { event: "call-signal" }, ({ payload }) => {
        if (payload?.toId !== userId || payload.fromId !== senderId) return;
        signalHandler.current?.(payload as CallSignal);
      });

      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") setConnection("Tersambung");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setConnection("Sambungan terputus. Coba muat ulang halaman.");
        }
      });
      const outgoing = supabase.channel(`martarombo:inbox:${senderId}:${userId}`, {
        config: { private: true, broadcast: { self: false, ack: true } },
      });
      let resolveReady: (ready: boolean) => void = () => {};
      const ready = new Promise<boolean>((resolve) => { resolveReady = resolve; });
      const timeout = window.setTimeout(() => resolveReady(false), 8000);
      outgoing.subscribe((status) => {
        if (status === "SUBSCRIBED") { window.clearTimeout(timeout); resolveReady(true); }
        else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) { window.clearTimeout(timeout); resolveReady(false); }
      });
      senderChannels.set(senderId, { channel: outgoing, ready });
      return [channel, outgoing];
    });

    return () => {
      senderChannels.clear();
      channels.flat().forEach((channel) => void supabase.removeChannel(channel));
    };
  }, [userId, sendSignal, onlinePeerKey]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel("martarombo:online", {
      config: { private: true, presence: { key: userId } },
    });

    const syncMembers = () => {
      const state = channel.presenceState<OnlineMember>();
      const unique = new Map<string, TrackedMember>();
      for (const [presenceKey, entries] of Object.entries(state)) {
        for (const entry of entries) {
          if (entry.kind !== "human" || typeof entry.identity !== "string") continue;
          const publicNumber = Number(entry.identity.slice(-3));
          if (!Number.isInteger(publicNumber) || publicNumber < 100 || publicNumber > 997) continue;
          const key = `${presenceKey}:${entry.identity}:${entry.clanId}`;
          unique.set(key, { ...entry, userId: presenceKey });
        }
      }
      const nextMembers = [...unique.values()];
      membersRef.current = nextMembers;
      setMembers(nextMembers);
    };

    channel.on("presence", { event: "sync" }, syncMembers);
    channel.on("presence", { event: "join" }, syncMembers);
    channel.on("presence", { event: "leave" }, syncMembers);
    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        setConnection("Daftar anggota diperbarui langsung");
        const result = await channel.track({
          kind: "human",
          identity,
          gender,
          groupId,
          groupName,
          clanId,
          clanName,
        });
        if (result !== "ok") setConnection("Belum berhasil menampilkan status hadirmu.");
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setConnection("Sambungan terputus. Coba muat ulang halaman.");
    });

    return () => {
      membersRef.current = [];
      setMembers([]);
      void supabase.removeChannel(channel);
    };
  }, [userId, identity, gender, groupId, groupName, clanId, clanName]);

  useEffect(() => {
    activeRef.current = activeConversation;
  }, [activeConversation]);

  const rememberAiHistory = useCallback((peerId: string, history: ChatMessage[]) => {
    setAiHistory((current) => {
      if (current[peerId] === history) return current;
      const next = { ...current, [peerId]: history };
      try { window.sessionStorage.setItem(aiHistoryKey, JSON.stringify(next)); } catch { /* Keep the in-memory conversation. */ }
      return next;
    });
  }, [aiHistoryKey]);

  useEffect(() => {
    lastActivity.current = Date.now();
    const markActivity = () => { lastActivity.current = Date.now(); };
    for (const event of ["pointerdown", "pointermove", "keydown", "touchstart", "scroll"]) window.addEventListener(event, markActivity);
    const timer = window.setInterval(() => {
      if (idleOpened.current || activeRef.current || Date.now() - lastActivity.current < 150_000) return;
      idleOpened.current = true;
      const peer = virtualMembers(stableMember)[0];
      setActiveConversation({ peer, mode: "chat", callId: null, mediaType: null, isChatInitiator: false, peerReady: true, initiate: true });
    }, 10_000);
    return () => {
      window.clearInterval(timer);
      for (const event of ["pointerdown", "pointermove", "keydown", "touchstart", "scroll"]) window.removeEventListener(event, markActivity);
    };
  }, [stableMember]);

  const visibleMembers = [...members, ...aiMembers];
  const filteredMembers = visibleMembers.filter((entry) => (groupFilter === "all" || entry.groupId === groupFilter) && (!memberSearch || `${entry.identity} ${entry.clanName} ${entry.groupName}`.toLowerCase().includes(memberSearch.toLowerCase())));
  const sorted = filteredMembers.sort((a, b) => {
    const aOwn = a.clanId === member.clanId ? 0 : 1;
    const bOwn = b.clanId === member.clanId ? 0 : 1;
    return aOwn - bOwn || a.groupName.localeCompare(b.groupName) || a.clanName.localeCompare(b.clanName) || a.identity.localeCompare(b.identity);
  });

  const groups = new Map<string, Map<string, TrackedMember[]>>();
  for (const visitor of sorted) {
    if (!groups.has(visitor.groupId)) groups.set(visitor.groupId, new Map());
    const clans = groups.get(visitor.groupId)!;
    if (!clans.has(visitor.clanId)) clans.set(visitor.clanId, []);
    clans.get(visitor.clanId)!.push(visitor);
  }

  function startCall(peer: CommunicationPeer, mediaType: CallMedia) {
    setIncomingInvite(null);
    setActiveConversation({ peer, mode: "outgoing", callId: crypto.randomUUID(), mediaType, isChatInitiator: true, peerReady: false });
  }

  return <div className="live-workspace">
    <section className="online-pane" aria-label="Anggota online">
      <div className="pane-heading"><div><span className="eyebrow">KOMUNITAS LANGSUNG</span><h2>Anggota Online <span>({visibleMembers.length})</span></h2></div><span className="live-indicator" aria-label="Status online" /></div>
      <p className="pane-caption">{connection}</p>
      <div className="filter-chips" role="group" aria-label="Filter puak">
        <button type="button" className={groupFilter === "all" ? "chip active" : "chip"} onClick={() => setGroupFilter("all")}>Semua</button>
        {[...new Map(visibleMembers.map((entry) => [entry.groupId, entry.groupName])).entries()].map(([id, name]) => <button key={id} type="button" className={groupFilter === id ? "chip active" : "chip"} onClick={() => setGroupFilter(id)}>{name.replace("Batak ", "")}</button>)}
      </div>
      <label className="search-control"><span className="sr-only">Cari marga atau anggota yang hadir</span><span aria-hidden="true">⌕</span><input value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Cari nama marga..." /></label>
      {sorted.length ? <div className="member-groups">{[...groups.entries()].map(([groupId, clans]) => <section key={groupId}><h3>{[...clans.values()][0][0].groupName}</h3>{[...clans.entries()].map(([clanId, clanMembers]) => <div key={clanId}><p className="clan-label">{clanMembers[0].clanName}</p><ul className="member-list">{clanMembers.map((visitor) => <li className="member-row" key={visitor.userId + visitor.identity}><span className="member-avatar" aria-label={visitor.gender === "pria" ? "Laki-laki" : "Perempuan"}>{visitor.gender === "pria" ? "♂" : "♀"}</span><span className="member-text"><strong>{visitor.identity}</strong><small><i className="online-dot" /> Sedang online{visitor.userId === userId ? " · Kamu" : ""}</small></span>{visitor.userId !== userId && <div className="member-actions"><button type="button" aria-label={"Sapa " + visitor.identity} title="Mulai ngobrol" onClick={() => setActiveConversation({ peer: visitor, mode: "chat", callId: null, mediaType: null, isChatInitiator: true, peerReady: visitor.kind === "ai" })}>▢</button>{visitor.kind === "human" && <><button type="button" aria-label={"Telepon " + visitor.identity} title="Panggilan suara" onClick={() => startCall(visitor, "audio")}>♫</button><button type="button" aria-label={"Panggilan video dengan " + visitor.identity} title="Panggilan video" onClick={() => startCall(visitor, "video")}>▣</button></>}</div>}</li>)}</ul></div>)}</section>)}</div> : <div className="list-empty"><strong>Belum ada yang cocok.</strong><p>Coba nama marga lain atau pilih puak berbeda.</p></div>}
    </section>
    <section className="chat-pane" aria-label="Panel percakapan">
      {incomingInvite && <div className="incoming-call" role="alert"><strong>{incomingInvite.mediaType === "audio" ? "Panggilan suara" : "Panggilan video"} dari {incomingInvite.peer.identity}</strong><div><button type="button" className="button button-primary" onClick={() => { setActiveConversation({ peer: incomingInvite.peer, mode: "incoming", callId: incomingInvite.callId, mediaType: incomingInvite.mediaType, isChatInitiator: false, peerReady: false }); setIncomingInvite(null); }}>Terima</button><button type="button" className="button button-outline" onClick={() => { const invite = incomingInvite; setIncomingInvite(null); void sendSignal(invite.peer.userId, "call-signal", { type: "rejected", callId: invite.callId, fromId: userId, toId: invite.peer.userId }); }}>Tolak</button></div></div>}
      {activeConversation ? <DirectConversation key={activeConversation.peer.userId + ":" + (activeConversation.callId ?? "chat")} userId={userId} identity={member.identity} peer={activeConversation.peer} mode={activeConversation.mode} callId={activeConversation.callId} mediaType={activeConversation.mediaType} isChatInitiator={activeConversation.isChatInitiator} peerReady={activeConversation.peerReady} sendSignal={sendSignal} registerSignalHandler={registerSignalHandler} initialMessages={activeConversation.peer.kind === "ai" ? aiHistory[activeConversation.peer.userId] ?? [] : []} onHistoryChange={activeConversation.peer.kind === "ai" ? rememberAiHistory : undefined} initiate={activeConversation.initiate} onClose={() => setActiveConversation(null)} /> :
        <div className="chat-empty"><div className="chat-pane-header"><span className="preview-symbol" aria-hidden="true">✦</span><div><h3>Ruang percakapan</h3><p>Tempat obrolan kita dimulai</p></div></div><div className="chat-preview-body"><span className="preview-label">OBROLAN PRIBADI</span><div className="empty-illustration" aria-hidden="true"><span>♧</span><span>◇</span><span>♧</span></div><h3>Mulai dengan sapaan kecil.</h3><p>Pilih anggota di sebelah kiri dan sapa mereka. Pesan hanya tersimpan sementara selama obrolan berlangsung.</p></div><div className="preview-input">Tulis sapaanmu di sini <span>➜</span></div></div>}
    </section>
  </div>;
}
