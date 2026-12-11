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
      ? `Tadi soal ${earlier.slice(0, 65)} menarik. Masih pengin ngobrolin itu?`
      : `Aku kepikiran obrolan kita tadi soal ${earlier.slice(0, 65)}. Ada bagian yang mau kamu ceritain lagi?`;
    return persona === "pria"
      ? `Horas, ${clanName}. Lagi ingin ngobrol soal marga atau hal lain?`
      : `Horas! Lagi kepikiran apa hari ini? Kalau mau, kita bisa ngobrol soal ${clanName} juga.`;
  }
  if (/\b(kamu|dirimu|anda)\b.*\b(ai|bot|manusia)\b|\b(ai|bot|manusia)\b.*\b(kamu|dirimu)\b/i.test(latest)) {
    return "Aku anggota virtual Martarombo yang membalas lewat pengetahuan di sini. Kalau mau, kita bisa lanjut ngobrol soal marga atau cerita yang sedang kamu pikirkan.";
  }
  if (/^(horas|halo|hai|pagi|malam|siang)[! .]*$/i.test(latest.trim())) {
    return persona === "pria" ? "Horas! Lagi ada yang ingin kamu ceritakan?" : "Horas! Senang bisa ngobrol. Hari ini kamu lagi kepikiran apa?";
  }
  if (/\b(capek|lelah|sedih|kesal|senang|bahagia|kangen)\b/i.test(latest) && !/\b(tarombo|marga|puak|adat|dalihan)\b/i.test(latest)) {
    const feeling = latest.match(/\b(capek|lelah|sedih|kesal|senang|bahagia|kangen)\b/i)?.[0].toLowerCase();
    return persona === "pria"
      ? `Kedengarannya kamu lagi ${feeling}. Mau cerita bagian yang paling terasa hari ini?`
      : `Aku dengar kamu lagi ${feeling}. Kalau nyaman, cerita sedikit lagi, ya?`;
  }
  if (/\b(terima kasih|makasih|thanks)\b/i.test(latest) && latest.length < 80) {
    return persona === "pria" ? "Sama-sama. Ada hal lain yang ingin kamu bahas?" : "Sama-sama! Kalau mau lanjut cerita, aku di sini.";
  }
  const entry = selectEntry(entries, turns);
  if (!entry) {
    const topic = words(latest).slice(0, 3).join(" ");
    return persona === "pria"
      ? pick([`Soal ${topic || "itu"}, catatan Martarombo belum cukup untuk menjawab pasti. Kamu pernah dengar versi ceritanya?`, `Aku belum menemukan keterangan tentang ${topic || "itu"} di sini. Kalau kamu punya petunjuk lain, kita bisa coba telusuri.`])
      : pick([`Hmm, catatan Martarombo belum memuat jawaban soal ${topic || "itu"}. Kamu dengar cerita itu dari mana?`, `Aku belum menemukan kisah ${topic || "itu"} di sini. Mau ceritakan versi yang kamu tahu?`]);
  }
  if (/\b(versi|berbeda|beda|perbedaan)\b/i.test(latest)) {
    const versions = entries.filter((item) => item.variant_group_key === "situmorang-birth-order");
    if (versions.length >= 2) return `Ada dua tuturan tentang urutannya. ${versions.slice(0, 2).map((item) => item.content).join(" ")} Kamu pernah mendengar versi yang mana?`;
  }
  const opening = persona === "pria"
    ? pick(["Yang tercatat begini:", "Kalau merujuk catatan yang ada:", "Ada catatan yang menyebut:"])
    : pick(["Aku menemukan cerita begini:", "Di catatan yang ada, ceritanya begini:", "Yang kutemukan menarik:"]);
  const source = entry.source_title ? ` (Sumber: ${entry.source_title}.)` : "";
  const follow = persona === "pria"
    ? pick(["Ada bagian yang ingin kamu telusuri lagi?", "Kamu pernah mendengar versi lain?", "Bagian mana yang paling ingin kamu pahami?"])
    : pick(["Kamu pernah dengar cerita yang agak berbeda?", "Mau kita lihat bagian mana lebih jauh?", "Ada bagian yang bikin kamu penasaran?"]);
  return `${opening} ${entry.content}${source} ${follow}`;
}
