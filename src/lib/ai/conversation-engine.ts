export type Turn = { role: "user" | "assistant"; content: string };
export type KnowledgeEntry = {
  id: string;
  title: string | null;
  topic: string;
  content: string;
  version_label: string;
  variant_group_key: string | null;
  source_title: string | null;
  source_url: string | null;
  notes: string | null;
  score: number;
};

const ignored = new Set([
  "apa", "apakah", "bagaimana", "berapa", "siapa", "yang", "dan", "atau", "dari", "dalam",
  "dengan", "untuk", "tentang", "itu", "ini", "aku", "saya", "kamu", "dia", "mereka", "nya",
  "adalah", "ada", "jadi", "dong", "nih", "ya", "kalau", "boleh", "cerita", "jelaskan", "tahu",
  "lebih", "lagi", "pertama", "kedua", "ketiga", "keempat", "kelima", "keenam", "ketujuh",
]);

function words(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => word.length >= 3 && !ignored.has(word));
}

function lastUserTurn(turns: Turn[]): string {
  return [...turns].reverse().find((turn) => turn.role === "user")?.content ?? "";
}

export function retrievalTerms(turns: Turn[], clanName: string): string[] {
  const latest = lastUserTurn(turns);
  const previous = turns.filter((turn) => turn.role === "user").slice(-3, -1).map((turn) => turn.content).join(" ");
  const followUp = /\b(itu|tadi|mereka|dia|maksudnya|lalu|terus|cabangnya|anaknya|versinya|yang ke|yang pertama|yang kedua|yang ketiga|yang keempat|yang kelima|yang keenam|yang ketujuh|nomor)\b/i.test(latest) || words(latest).length === 0;
  const focus = followUp ? `${latest} ${previous}` : latest;
  const selected = [...new Set(words(focus))];
  if (/\b(sipituama|sipitu ama|pitu ama)\b/i.test(focus)) selected.unshift("sipituama");
  if (/\b(dalihan|hula.hula|dongan|boru)\b/i.test(focus)) selected.unshift("dalihan");
  if (/\b(tarombo|silsilah|leluhur|keturunan|cabang)\b/i.test(focus) && !selected.includes("tarombo")) selected.push("tarombo");
  if (followUp && !selected.includes(clanName.toLowerCase())) selected.push(clanName.toLowerCase());
  return [...new Set(selected)].slice(0, 12);
}

function selectEntry(entries: KnowledgeEntry[], turns: Turn[]): KnowledgeEntry | null {
  const latest = lastUserTurn(turns).toLowerCase();
  if (!entries.length) return null;
  const namedClan = latest.match(/\bmarga\s+([\p{L}]{4,})/u)?.[1];
  if (namedClan && !entries.some((entry) => `${entry.title ?? ""} ${entry.content}`.toLowerCase().includes(namedClan))) return null;
  const ordinals = ["pertama", "kedua", "ketiga", "keempat", "kelima", "keenam", "ketujuh"];
  const requestedOrder = ordinals.find((word, index) => latest.includes(word) || latest.includes(`ke-${index + 1}`) || latest.includes(`nomor ${index + 1}`));
  if (requestedOrder) {
    const exact = entries.find((entry) => entry.content.toLowerCase().includes(`unsur ${requestedOrder} dalam daftar tujuh sipituama`));
    if (exact) return exact;
  }
  const ordered = [...entries].sort((a, b) => {
    const boost = (entry: KnowledgeEntry) => {
      const title = (entry.title ?? "").toLowerCase();
      let value = entry.score;
      if (/sipituama|sipitu ama|cabang/.test(latest) && /sipituama/.test(title)) value += 30;
      if (/lontung/.test(latest) && /lontung/.test(title)) value += 25;
      if (/dalihan/.test(latest) && /dalihan/.test(title)) value += 20;
      if (/\b(pertama|kedua|ketiga|keempat|kelima|keenam|ketujuh|nomor|urutan|ke-[1-7])\b/.test(latest) && /dalam sipituama/.test(title)) value += 10;
      return value;
    };
    return boost(b) - boost(a);
  });
  return ordered[0];
}

function variant(seed: string, count: number): number {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return Math.abs(hash) % count;
}

export function composeReply(input: {
  turns: Turn[];
  persona: "pria" | "wanita";
  initiate: boolean;
  clanName: string;
  entries: KnowledgeEntry[];
}): string {
  const { turns, persona, initiate, clanName, entries } = input;
  const latest = lastUserTurn(turns);
  const seed = `${persona}:${latest}:${turns.length}`;
  const pick = (choices: string[]) => choices[variant(seed, choices.length)];
  if (initiate) {
    const earlier = turns.filter((turn) => turn.role === "user").at(-1)?.content;
    if (earlier) return persona === "pria"
      ? `Tadi kamu sempat cerita soal ${earlier.slice(0, 65)}. Masih ingin melanjutkannya?`
      : `Aku ingat kamu cerita soal ${earlier.slice(0, 65)}. Ada bagian lain yang ingin kamu bagi?`;
    return persona === "pria"
      ? `Horas, ${clanName}. Apa kabar? Ada cerita yang ingin kamu bagi?`
      : `Horas! Senang bisa berkenalan. Hari ini kamu ingin ngobrol soal apa?`;
  }
  if (/\b(kamu|dirimu|anda)\b.*\b(ai|bot|manusia)\b|\b(ai|bot|manusia)\b.*\b(kamu|dirimu)\b/i.test(latest)) {
    return "Aku anggota virtual di Martarombo, bukan orang sungguhan. Tapi aku bisa menemani ngobrol dari pengetahuan yang tersedia di sini. Kamu tadi ingin membahas apa?";
  }
  if (/^(horas|halo|hai|pagi|malam|siang)[! .]*$/i.test(latest.trim())) {
    return persona === "pria" ? "Horas! Apa kabar? Ada yang ingin kamu ceritakan?" : "Horas! Senang disapa. Apa kabar hari ini?";
  }
  if (/\b(capek|lelah|sedih|kesal|senang|bahagia|kangen)\b/i.test(latest) && !/\b(tarombo|marga|puak|adat|dalihan)\b/i.test(latest)) {
    const feeling = latest.match(/\b(capek|lelah|sedih|kesal|senang|bahagia|kangen)\b/i)?.[0].toLowerCase();
    return persona === "pria"
      ? `Kedengarannya hari ini kamu sedang ${feeling}. Mau cerita apa yang terjadi?`
      : `Berat juga kalau sedang ${feeling}. Kalau berkenan, cerita sedikit lagi, ya.`;
  }
  if (/\b(terima kasih|makasih|thanks)\b/i.test(latest) && latest.length < 80) {
    return persona === "pria" ? "Sama-sama. Mau ngobrol soal hal lain?" : "Sama-sama. Kalau masih ingin cerita, aku siap mendengarkan.";
  }
  const entry = selectEntry(entries, turns);
  if (!entry) {
    const topic = words(latest).slice(0, 3).join(" ");
    return persona === "pria"
      ? pick([`Soal ${topic || "itu"}, aku belum punya keterangan yang cukup untuk menjawab dengan yakin. Kamu pernah dengar ceritanya?`, `Aku belum menemukan banyak bahan tentang ${topic || "itu"}. Kalau kamu tahu sedikit, boleh cerita; kita coba pahami bersama.`])
      : pick([`Hmm, aku belum menemukan cerita tentang ${topic || "itu"} di bahan yang ada. Kamu mendengarnya dari mana?`, `Untuk ${topic || "itu"}, keterangannya belum ada di sini. Versi yang kamu tahu seperti apa?`]);
  }
  if (/\b(versi|berbeda|beda|perbedaan)\b/i.test(latest)) {
    const versions = entries.filter((item) => item.variant_group_key === "situmorang-birth-order");
    if (versions.length >= 2) return `Ada dua tuturan tentang urutannya. ${versions.slice(0, 2).map((item) => item.content).join(" ")} Kamu pernah mendengar versi yang mana?`;
  }
  const opening = persona === "pria"
    ? pick(["Di bahan yang ada, ceritanya begini:", "Salah satu catatan menyebut begini:", "Ada tuturan yang menceritakan:"])
    : pick(["Aku menemukan satu cerita begini:", "Salah satu tuturan yang tercatat berbunyi:", "Di bahan yang tersedia, diceritakan:"]);
  const source = entry.source_title ? ` (Rujukan: ${entry.source_title}.)` : "";
  const follow = persona === "pria"
    ? pick(["Kamu pernah dengar cerita yang berbeda?", "Bagian mana yang ingin kamu tanyakan lagi?", "Di keluargamu ada tuturan lain?"])
    : pick(["Di keluargamu pernah dengar versi lain?", "Bagian mana yang paling membuatmu penasaran?", "Mau kita bicarakan bagian lainnya?"]);
  return `${opening} ${entry.content}${source} ${follow}`;
}
