"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

export type CommunicationPeer = {
  userId: string;
  kind: "human" | "ai";
  identity: string;
  gender: "pria" | "wanita" | null;
  groupId: string;
  groupName: string;
  clanId: string;
  clanName: string;
};

export type CallSignal = {
  type: "accepted" | "rejected" | "busy" | "offer" | "answer" | "ice" | "ended";
  callId: string;
  fromId: string;
  toId: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

export type CallMedia = "audio" | "video";

export type ChatMessage = {
  id: string;
  senderId: string;
  senderType: "human" | "ai";
  identity: string;
  text: string;
  sentAt: string;
};

type Props = {
  userId: string;
  identity: string;
  peer: CommunicationPeer;
  mode: "chat" | "outgoing" | "incoming";
  callId: string | null;
  mediaType: CallMedia | null;
  isChatInitiator: boolean;
  peerReady: boolean;
  sendSignal: (targetId: string, event: string, payload: Record<string, unknown>) => Promise<boolean>;
  registerSignalHandler: (handler: ((signal: CallSignal) => void) | null) => void;
  initialMessages?: ChatMessage[];
  onHistoryChange?: (peerId: string, messages: ChatMessage[]) => void;
  initiate?: boolean;
  onClose: () => void;
};

const STUN_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
];

function friendlyConnection(state: string): string {
  return ({
    new: "menunggu",
    checking: "mencari sambungan",
    connecting: "menyambungkan",
    connected: "tersambung",
    completed: "tersambung",
    disconnected: "terputus",
    failed: "belum berhasil",
    closed: "selesai",
  } as Record<string, string>)[state] ?? "berlangsung";
}

export default function DirectConversation({
  userId,
  identity,
  peer,
  mode,
  callId,
  mediaType,
  isChatInitiator,
  peerReady,
  sendSignal,
  registerSignalHandler,
  initialMessages = [],
  onHistoryChange,
  initiate = false,
  onClose,
}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [channelStatus, setChannelStatus] = useState(peer.kind === "ai" ? "Siap ngobrol" : "Sebentar, menyambungkan obrolan...");
  const [aiBusy, setAiBusy] = useState(false);
  const [callStatus, setCallStatus] = useState(mode === "chat" ? "" : mode === "outgoing" ? "Memanggil..." : "Menyiapkan panggilan...");
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callError, setCallError] = useState("");
  const [iceStatus, setIceStatus] = useState("new");
  const [peerStatus, setPeerStatus] = useState("new");
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const remoteAudio = useRef<HTMLAudioElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const setupTimer = useRef<number | null>(null);
  const recoveryTimer = useRef<number | null>(null);
  const restartTimer = useRef<number | null>(null);
  const restartCount = useRef(0);
  const inboxSender = useRef(sendSignal);
  const conversationChannel = useRef<RealtimeChannel | null>(null);
  const outgoingChannel = useRef<RealtimeChannel | null>(null);
  const messagesRef = useRef<ChatMessage[]>(initialMessages);
  const aiPending = useRef<AbortController | null>(null);
  const aiDelay = useRef<number | null>(null);
  const initiatedRef = useRef(false);

  useEffect(() => { onHistoryChange?.(peer.userId, messages); }, [messages, onHistoryChange, peer.userId]);

  const appendMessage = useCallback((message: ChatMessage) => {
    const next = [...messagesRef.current, message].slice(-200);
    messagesRef.current = next;
    setMessages(next);
  }, []);

  useEffect(() => {
    inboxSender.current = sendSignal;
  }, [sendSignal]);

  const sendCallSignal = useCallback(
    (type: CallSignal["type"], extra: Partial<CallSignal> = {}) => {
      if (!callId) return Promise.resolve(false);
      return inboxSender.current(peer.userId, "call-signal", {
        ...extra,
        type,
        callId,
        fromId: userId,
        toId: peer.userId,
      });
    },
    [callId, peer.userId, userId]
  );

  const clearTimers = useCallback(() => {
    for (const timer of [setupTimer, recoveryTimer, restartTimer]) {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const closeCall = useCallback((notifyPeer: boolean) => {
    clearTimers();
    if (notifyPeer) void sendCallSignal("ended");
    pcRef.current?.close();
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    pendingIce.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setCallStatus("Panggilan berakhir");
  }, [sendCallSignal, clearTimers]);

  const createConnection = useCallback(async () => {
    if (pcRef.current) return pcRef.current;

    let iceServers = STUN_SERVERS;
    try {
      const response = await fetch("/api/turn-credentials", { cache: "no-store" });
      if (response.ok) {
        const turn = (await response.json()) as {
          urls: string[];
          username: string;
          credential: string;
        };
        iceServers = [...STUN_SERVERS, {
          urls: turn.urls,
          username: turn.username,
          credential: turn.credential,
        }];
      }
    } catch {
      // Public STUN remains available if the optional TURN endpoint is unreachable.
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mediaType === "video" });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError") throw new Error("Izin mikrofon atau kamera belum diberikan. Ubah izin di browser, lalu coba lagi.");
      if (name === "NotFoundError") throw new Error("Perangkat mikrofon atau kamera belum ditemukan.");
      if (name === "NotReadableError") throw new Error("Mikrofon atau kamera sedang dipakai aplikasi lain.");
      throw error;
    }
    localStreamRef.current = stream;
    setLocalStream(stream);
    const pc = new RTCPeerConnection({ iceServers });
    pcRef.current = pc;
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.ontrack = (event) => {
      const incoming = event.streams[0];
      if (incoming) {
        remoteStreamRef.current = incoming;
        setRemoteStream(incoming);
      }
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) void sendCallSignal("ice", { candidate: event.candidate.toJSON() });
    };
    pc.oniceconnectionstatechange = () => setIceStatus(pc.iceConnectionState);
    pc.onconnectionstatechange = () => {
      setPeerStatus(pc.connectionState);
      if (pc.connectionState === "connected") {
        clearTimers();
        setCallStatus("Panggilan tersambung");
      } else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        setCallStatus("Sambungan terputus. Mencoba menyambungkan kembali...");
        if (recoveryTimer.current === null) {
          recoveryTimer.current = window.setTimeout(() => {
            if (pc.connectionState !== "connected" && pc.connectionState !== "closed") {
              closeCall(true);
              setCallStatus("Panggilan belum tersambung kembali.");
            }
          }, 15_000);
        }
        if (mode === "outgoing" && restartCount.current < 1 && restartTimer.current === null) {
          restartTimer.current = window.setTimeout(async () => {
            restartTimer.current = null;
            if (pc.connectionState === "connected" || pc.signalingState !== "stable") return;
            restartCount.current++;
            try {
              pc.restartIce();
              const offer = await pc.createOffer({ iceRestart: true });
              await pc.setLocalDescription(offer);
              if (!await sendCallSignal("offer", { sdp: offer })) throw new Error("Sambungan ulang belum berhasil.");
            } catch {
              setCallError("Sambungan ulang belum berhasil. Akhiri panggilan dan coba lagi.");
            }
          }, 2_000);
        }
      }
    };
    setupTimer.current = window.setTimeout(() => {
      if (pc.connectionState !== "connected" && pc.connectionState !== "closed") {
        closeCall(true);
        setCallStatus("Belum tersambung. Kamu bisa coba panggil lagi.");
      }
    }, 30_000);
    return pc;
  }, [sendCallSignal, mediaType, clearTimers, closeCall, mode]);

  const applyPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    if (!pc.remoteDescription) return;
    const candidates = pendingIce.current.splice(0);
    for (const candidate of candidates) {
      await pc.addIceCandidate(candidate);
    }
  }, []);

  const handleCallSignal = useCallback(async (signal: CallSignal) => {
    if (!callId || signal.callId !== callId || signal.fromId !== peer.userId) return;
    try {
      if (signal.type === "rejected" || signal.type === "busy" || signal.type === "ended") {
        closeCall(false);
        setCallStatus(signal.type === "rejected" ? "Panggilan belum diterima" : signal.type === "busy" ? "Anggota ini sedang berbincang" : "Panggilan berakhir");
        return;
      }
      if (signal.type === "accepted" && mode === "outgoing") {
        setCallStatus("Menyiapkan suara dan gambar...");
        const pc = await createConnection();
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (!await sendCallSignal("offer", { sdp: offer })) throw new Error("Panggilan belum tersambung. Coba lagi sebentar.");
        setCallStatus("Menyambungkan panggilan...");
        return;
      }
      if (signal.type === "offer" && signal.sdp && mode === "incoming") {
        setCallStatus("Menyiapkan suara dan gambar...");
        const pc = await createConnection();
        await pc.setRemoteDescription(signal.sdp);
        await applyPendingIce(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (!await sendCallSignal("answer", { sdp: answer })) throw new Error("Panggilan belum tersambung. Coba lagi sebentar.");
        setCallStatus("Menyambungkan panggilan...");
        return;
      }
      if (signal.type === "answer" && signal.sdp && mode === "outgoing" && pcRef.current) {
        await pcRef.current.setRemoteDescription(signal.sdp);
        await applyPendingIce(pcRef.current);
        return;
      }
      if (signal.type === "ice" && signal.candidate) {
        if (pcRef.current?.remoteDescription) await pcRef.current.addIceCandidate(signal.candidate);
        else pendingIce.current.push(signal.candidate);
      }
    } catch (error) {
      closeCall(true);
      setCallError(error instanceof Error ? error.message : "Ada kendala saat memulai panggilan. Coba lagi.");
      setCallStatus("Panggilan belum tersambung");
    }
  }, [callId, peer.userId, closeCall, mode, createConnection, sendCallSignal, applyPendingIce]);

  useEffect(() => {
    registerSignalHandler(handleCallSignal);
    return () => registerSignalHandler(null);
  }, [handleCallSignal, registerSignalHandler]);

  useEffect(() => {
    if (mode !== "outgoing" || !callId || callStatus !== "Memanggil...") return;
    const timeout = window.setTimeout(() => {
      setCallStatus("Belum ada jawaban");
      void sendCallSignal("ended");
    }, 30_000);
    return () => window.clearTimeout(timeout);
  }, [mode, callId, callStatus, sendCallSignal]);

  useEffect(() => {
    if (localVideo.current) localVideo.current.srcObject = localStream;
  }, [localStream]);
  useEffect(() => {
    if (remoteVideo.current) remoteVideo.current.srcObject = remoteStream;
  }, [remoteStream]);
  useEffect(() => {
    if (remoteAudio.current) remoteAudio.current.srcObject = remoteStream;
  }, [remoteStream]);

  const requestAiReply = useCallback(async (isOpening: boolean) => {
    if (peer.kind !== "ai" || aiPending.current) return;
    const controller = new AbortController();
    aiPending.current = controller;
    setAiBusy(true);
    const started = Date.now();
    try {
      const history = messagesRef.current;
      const remembered = history.slice(0, -22).filter((message) =>
        message.senderId === userId && (/\b(?:aku|saya|keluargaku|keluarga saya)\b.{0,50}\b(?:marga|orang|bermarga|asal|dari|tinggal di)\b/i.test(message.text)
          || /^(Samosir|Jakarta|Medan|Toba|Balige|Tarutung|Bandung|Surabaya|Pematangsiantar)[!. ]*$/i.test(message.text))
      ).slice(0, 2);
      const response = await fetch("/api/ai/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persona: peer.gender,
          initiate: isOpening,
          turns: [...remembered, ...history.slice(-22)].map((message) => ({
            role: message.senderId === userId ? "user" : "assistant",
            content: message.text,
          })),
        }),
        signal: controller.signal,
        cache: "no-store",
      });
      const result = await response.json() as { reply?: string; error?: string };
      if (!response.ok || !result.reply) throw new Error("Balasan belum bisa disiapkan. Coba kirim pesan lagi sebentar.");
      const targetDelay = 3000 + Math.floor(Math.random() * 5001);
      const remaining = targetDelay - (Date.now() - started);
      if (remaining > 0) await new Promise<void>((resolve) => {
        aiDelay.current = window.setTimeout(resolve, remaining);
        controller.signal.addEventListener("abort", () => resolve(), { once: true });
      });
      if (controller.signal.aborted) return;
      appendMessage({
        id: crypto.randomUUID(), senderId: peer.userId, senderType: "ai",
        identity: peer.identity, text: result.reply, sentAt: new Date().toISOString(),
      });
      setChannelStatus("Obrolan tersambung");
    } catch {
      if (!controller.signal.aborted) setChannelStatus("Obrolan sedang tersendat. Coba lagi sebentar.");
    } finally {
      if (aiPending.current === controller) aiPending.current = null;
      setAiBusy(false);
    }
  }, [peer.kind, peer.gender, peer.userId, peer.identity, userId, appendMessage]);

  useEffect(() => {
    if (peer.kind === "ai" && initiate && !initiatedRef.current) {
      initiatedRef.current = true;
      void requestAiReply(true);
    }
    return () => {
      aiPending.current?.abort();
      if (aiDelay.current !== null) window.clearTimeout(aiDelay.current);
    };
  }, [peer.kind, initiate, requestAiReply]);

  useEffect(() => {
    if (peer.kind === "ai") return;
    const supabase = createClient();
    const channel = supabase.channel(`martarombo:dm:${userId}:${peer.userId}`, {
      config: { private: true, broadcast: { self: false } },
    });
    const senderChannel = supabase.channel(`martarombo:dm:${peer.userId}:${userId}`, {
      config: { private: true, broadcast: { self: false } },
    });
    conversationChannel.current = channel;
    outgoingChannel.current = senderChannel;
    channel.on("broadcast", { event: "chat-message" }, ({ payload }) => {
      if (payload?.toId !== userId || payload?.fromId !== peer.userId) return;
      appendMessage(payload.message as ChatMessage);
    });
    let receiverReady = false;
    let senderReady = false;
    let invitationSent = false;
    const onReady = async () => {
      if (!receiverReady || !senderReady) return;
      setChannelStatus("Obrolan tersambung");
      if (invitationSent) return;
      invitationSent = true;
        if (mode === "chat" && isChatInitiator) {
          const sent = await inboxSender.current(peer.userId, "chat-invite", {
            fromId: userId,
            toId: peer.userId,
          });
          if (!sent) console.warn("Undangan chat belum terkirim; akan dicoba kembali.");
        } else if (mode === "chat") {
          const sent = await inboxSender.current(peer.userId, "chat-ready", {
            fromId: userId,
            toId: peer.userId,
          });
          if (!sent) setChannelStatus("Obrolan tersambung, tapi sapaan belum sampai ke temanmu.");
        } else if (mode === "outgoing" && callId) {
          const sent = await inboxSender.current(peer.userId, "call-invite", {
            callId,
            fromId: userId,
            toId: peer.userId,
            mediaType,
          });
          if (!sent) console.warn("Undangan panggilan belum terkirim; akan dicoba kembali.");
        } else if (mode === "incoming" && callId) {
          const sent = await sendCallSignal("accepted");
          if (!sent) setCallStatus("Belum bisa menerima panggilan.");
        }
    };
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") { receiverReady = true; void onReady(); }
      else if (["CHANNEL_ERROR", "TIMED_OUT"].includes(status)) setChannelStatus("Obrolan belum tersambung. Periksa internetmu, lalu coba lagi.");
    });
    senderChannel.subscribe((status) => {
      if (status === "SUBSCRIBED") { senderReady = true; void onReady(); }
      else if (["CHANNEL_ERROR", "TIMED_OUT"].includes(status)) setChannelStatus("Obrolan belum tersambung. Periksa internetmu, lalu coba lagi.");
    });
    return () => {
      clearTimers();
      conversationChannel.current = null;
      outgoingChannel.current = null;
      void supabase.removeChannel(channel);
      void supabase.removeChannel(senderChannel);
      if (pcRef.current) void sendCallSignal("ended");
      pcRef.current?.close();
      pcRef.current = null;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    };
  }, [userId, peer.userId, peer.kind, mode, callId, sendCallSignal, isChatInitiator, mediaType, clearTimers, appendMessage]);

  useEffect(() => {
    if (channelStatus !== "Obrolan tersambung") return;
    if (mode === "chat" && isChatInitiator && !peerReady) {
      const timer = window.setInterval(() => {
        void inboxSender.current(peer.userId, "chat-invite", { fromId: userId, toId: peer.userId });
      }, 3000);
      return () => window.clearInterval(timer);
    }
    if (mode === "outgoing" && callId && callStatus === "Memanggil...") {
      const timer = window.setInterval(() => {
        void inboxSender.current(peer.userId, "call-invite", { callId, fromId: userId, toId: peer.userId, mediaType });
      }, 3000);
      return () => window.clearInterval(timer);
    }
  }, [channelStatus, mode, isChatInitiator, peerReady, peer.userId, userId, callId, callStatus, mediaType]);

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || (peer.kind === "human" && channelStatus !== "Obrolan tersambung") || aiBusy) return;
    const message: ChatMessage = {
      id: crypto.randomUUID(),
      senderId: userId,
      senderType: "human",
      identity,
      text,
      sentAt: new Date().toISOString(),
    };
    appendMessage(message);
    setDraft("");
    if (peer.kind === "ai") {
      void requestAiReply(false);
      return;
    }
    const channel = outgoingChannel.current;
    if (!channel) return;
    const result = await channel.send({
      type: "broadcast",
      event: "chat-message",
      payload: { fromId: userId, toId: peer.userId, message },
    });
    if (result !== "ok") setChannelStatus("Pesan belum terkirim. Coba kirim sekali lagi.");
  }

  return <section className="conversation-root" aria-label={"Percakapan dengan " + peer.identity}>
    <header className="chat-pane-header conversation-header">
      <span className="member-avatar" aria-label={peer.gender === "pria" ? "Laki-laki" : "Perempuan"}>{peer.gender === "pria" ? "♂" : "♀"}</span>
      <div><h3>{peer.identity}</h3><p><i className="online-dot" /> {peer.groupName} · {peer.clanName}</p></div>
      <button className="close-conversation" type="button" onClick={() => { closeCall(true); onClose(); }} aria-label="Tutup percakapan">×</button>
    </header>
    <p className="connection-line" role="status">{channelStatus}</p>
    {callId && <div className="call-panel"><div className="call-panel-heading"><strong>{callStatus}</strong><button type="button" className="button button-primary" onClick={() => closeCall(true)}>Akhiri panggilan</button></div>{callError && <p className="form-error">{callError}</p>}<p>Suara: {friendlyConnection(iceStatus)} · Panggilan: {friendlyConnection(peerStatus)}</p>{mediaType === "audio" && <audio ref={remoteAudio} autoPlay controls aria-label="Suara anggota lain" />}{mediaType === "video" && <div className="video-grid"><video ref={remoteVideo} autoPlay playsInline controls aria-label="Video anggota lain" /><video ref={localVideo} autoPlay playsInline muted aria-label="Pratinjau videomu" /></div>}</div>}
    <div className="message-area" aria-live="polite">{messages.length ? messages.map((message) => <article key={message.id} className={message.senderId === userId ? "message mine" : "message theirs"}><span className="message-avatar" aria-hidden="true">{message.senderId === userId ? "●" : peer.gender === "pria" ? "♂" : "♀"}</span><div><small>{message.identity}</small><p>{message.text}</p></div></article>) : <div className="conversation-placeholder"><span aria-hidden="true">◇</span><p>Mulai saja dengan “Horas”. Obrolan ini hanya ada selama sesi berlangsung.</p></div>}</div>
    <form onSubmit={sendMessage} className="message-form"><label className="sr-only" htmlFor="chat-message">Tulis pesan</label><input id="chat-message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} placeholder="Tulis pesan..." /><button disabled={(peer.kind === "human" && (channelStatus !== "Obrolan tersambung" || (isChatInitiator && !peerReady))) || aiBusy || !draft.trim()} aria-label="Kirim pesan">➤</button></form>
    {aiBusy && <p className="pending-reply" role="status">Sebentar, ya...</p>}
    {peer.kind === "human" && mode === "chat" && isChatInitiator && !peerReady && <p className="pending-reply">Menunggu {peer.identity} bergabung ke obrolan...</p>}
  </section>;
}
