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
  const followUp = /\b(ini|itu|tadi|mereka|dia|maksudnya|lalu|terus|cabangnya|anaknya|versinya|yang ke|yang pertama|yang kedua|yang ketiga|yang keempat|yang kelima|yang keenam|yang ketujuh|nomor)\b/i.test(latest) || words(latest).length === 0;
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
  const mentioned = latest.match(/\bmarga\s+([\p{L}]{4,})/u)?.[1];
  const namedClan = mentioned && !["ini", "itu", "tadi", "yang"].includes(mentioned) ? mentioned : null;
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

function conversationalContent(content: string): string {
  return content
    .replace(/^Artikel (\S+) menempatkan /i, "Menurut $1, ")
    .replace(/^Sebuah teks (.+?) menuturkan /i, "Menurut teks $1, ")
    .replace(/^Pendahuluan skripsi (.+?) menyebut /i, "Dalam skripsi $1, disebutkan ")
    .replace(/^Sumber itu menyebut /i, "Di sana juga disebutkan ");
}

const culture = /\b(marga|tarombo|silsilah|leluhur|keturunan|puak|batak|dalihan|partuturan|adat|situmorang|sipitu\s?ama|lontung|siringo|sitohang|hula.hula)\b/i;
const question = /\b(apa|apakah|siapa|bagaimana|gimana|kenapa|mengapa|asal|sejarah|cerita|jelaskan|tahu|hubungan|versi|urutan|anak|cabang)\b|\?/i;
const followUp = /^(dan |kalau |terus |lalu |nah |oh |jadi |tapi |yang |bagaimana |gimana |apa )?.*\b(itu|tadi|mereka|dia|maksudnya|cabangnya|anaknya|versinya|urutannya|yang pertama|yang kedua|yang ketiga|nomor [1-7])\b/i;

function previousUserTurns(turns: Turn[]): string[] {
  return turns.filter((turn) => turn.role === "user").slice(0, -1).map((turn) => turn.content);
}

function personalContext(turns: Turn[], clanName: string) {
  const userText = turns.filter((turn) => turn.role === "user").map((turn) => turn.content);
  const clan = [...userText].reverse().map((text) => text.match(/\b(?:aku|saya|keluargaku|keluarga saya)\s+(?:orang|bermarga|marga)\s+([\p{L}-]+)/iu)?.[1]).find(Boolean) ?? clanName;
  return { clan };
}

export function needsKnowledge(turns: Turn[]): boolean {
  const latest = lastUserTurn(turns).trim();
  if (!latest) return false;
  if (/^(aku|saya|keluargaku|keluarga saya)\b/i.test(latest) && !question.test(latest)) return false;
  if (culture.test(latest) && question.test(latest)) return true;
  if (culture.test(latest) && /^(tentang|soal)\b/i.test(latest)) return true;
  const previous = previousUserTurns(turns);
  return followUp.test(latest) && culture.test(previous.slice(-3).join(" "));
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
  const priorReplies = turns.filter((turn) => turn.role === "assistant").slice(-4).map((turn) => turn.content);
  const pick = (choices: string[]) => {
    const start = variant(seed, choices.length);
    return choices.map((_, index) => choices[(start + index) % choices.length]).find((choice) => !priorReplies.includes(choice)) ?? choices[start];
  };
  const context = personalContext(turns, clanName);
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
  if (/^(horas|halo|hai|hei|selamat pagi|pagi|malam|siang)[! .]*$/i.test(latest.trim())) {
    return pick(persona === "pria" ? ["Horas! Apa kabar?", "Horas bah! Lagi ingin ngobrol soal apa?", "Hai! Senang bertemu di sini."] : ["Horas! Apa kabarmu hari ini?", "Hai! Senang kamu menyapa.", "Horas, semoga harimu menyenangkan. Lagi apa?"]);
  }
  if (/\b(apa kabar|gimana kabar|bagaimana kabar|kabarmu|sehat kah|sehat\?)\b/i.test(latest)) {
    return pick(persona === "pria" ? ["Baik bah, sehat! Kau sendiri bagaimana?", "Baik, terima kasih sudah bertanya. Hari ini kau bagaimana?", "Sehat dan siap ngobrol. Kau apa kabar?"] : ["Baik, makasih sudah menanyakan. Kamu sendiri bagaimana?", "Baik kok! Senang bisa ngobrol denganmu.", "Baik, bah. Semoga harimu juga menyenangkan."]);
  }
  const placeMention = latest.match(/\b(?:aku|saya|kami|keluargaku|keluarga saya)\b.{0,35}\b(?:di|dari|asal|tinggal di)\s+(Samosir|Jakarta|Medan|Toba|Balige|Tarutung|Bandung|Surabaya|Pematangsiantar)\b/i)?.[1]
    ?? (/^(Samosir|Jakarta|Medan|Toba|Balige|Tarutung|Bandung|Surabaya|Pematangsiantar)[!. ]*$/i.test(latest.trim()) ? latest.trim().replace(/[!. ]+$/, "") : null);
  if (placeMention && !question.test(latest)) {
    const wasKnown = previousUserTurns(turns).some((turn) => new RegExp(`\\b${placeMention}\\b`, "i").test(turn));
    if (wasKnown) return pick([`Iya, tadi kamu bilang ${placeMention}. Ada cerita menarik dari sana?`, `Oh iya, ${placeMention}. Apa yang paling kamu suka dari sana?`]);
    if (previousUserTurns(turns).some((turn) => /\b(?:marga|orang)\s+[\p{L}-]+/iu.test(turn))) return pick(persona === "pria" ? [`Oh, ${placeMention}! Keluarga ${context.clan} di sana, ya. Masih sering pulang kampung?`, `Dari ${placeMention} rupanya. Sudah lama keluargamu di sana?`] : [`Oh, ${placeMention}! Keluarga ${context.clan} dari sana, ya. Masih sering pulang kampung?`, `Wah, ${placeMention}. Cerita keluargamu di sana pasti menarik.`]);
    return pick([`Oh, di ${placeMention} rupanya. Sudah lama tinggal di sana?`, `${placeMention}, ya. Bagaimana suasananya di sana akhir-akhir ini?`, `Wah, ${placeMention}. Kamu suka tinggal di sana?`]);
  }
  const selfClan = latest.match(/\b(?:aku|saya|keluargaku|keluarga saya)\s+(?:orang|bermarga|marga)\s+([\p{L}-]+)/iu)?.[1];
  if (selfClan && !question.test(latest)) return pick([`Wah, ${selfClan}. Dari daerah mana keluargamu?`, `${selfClan}, ya! Ada cerita keluarga yang sedang kamu cari?`, `Horas, ${selfClan}! Senang mendengar ceritamu.`]);
  if (/\b(?:mencari|menelusuri|ingin tahu)\b.{0,35}\b(?:tarombo|silsilah|keluarga)\b/i.test(latest) && !/\?/.test(latest)) {
    return pick([`Wah, menarik itu! Margamu apa? Siapa tahu kita bisa membahasnya bersama.`, `Menelusuri keluarga memang seru. Kamu sudah tahu nama marga atau asal kampungnya?`]);
  }
  if (/\b(capek|lelah|sedih|kesal|senang|bahagia|kangen)\b/i.test(latest) && !/\b(tarombo|marga|puak|adat|dalihan)\b/i.test(latest)) {
    const feeling = latest.match(/\b(capek|lelah|sedih|kesal|senang|bahagia|kangen)\b/i)?.[0].toLowerCase();
    return feeling === "senang" || feeling === "bahagia"
      ? pick([`Asyik, ikut senang mendengarnya! Apa yang membuatmu ${feeling}?`, `Wah, kabar bagus itu bah!`])
      : pick(persona === "pria" ? [`Kedengarannya kamu sedang ${feeling}. Mau cerita apa yang terjadi?`, `Adih, semoga segera lebih ringan. Aku dengarkan kalau kau mau cerita.`] : [`Aku dengar kamu sedang ${feeling}. Kalau berkenan, cerita sedikit lagi, ya.`, `Adih, pasti tidak mudah. Aku di sini mendengarkan.`]);
  }
  if (/\b(terima kasih|makasih|thanks)\b/i.test(latest) && latest.length < 80) {
    return persona === "pria" ? "Sama-sama. Mau ngobrol soal hal lain?" : "Sama-sama. Kalau masih ingin cerita, aku siap mendengarkan.";
  }
  if (!needsKnowledge(turns)) {
    if (/\b(kerja|bekerja|kuliah|sekolah|masak|jalan-jalan|liburan|pulang kampung)\b/i.test(latest)) return pick(["Oh begitu. Bagaimana ceritanya?", "Wah, kedengarannya ada banyak cerita di situ.", "Seru juga. Apa yang paling berkesan buatmu?"]);
    if (/\b(menurutmu|pendapatmu|kamu suka|lebih suka)\b/i.test(latest)) return pick(["Hmm, menarik juga dipikirkan. Kalau menurutmu bagaimana?", "Aku suka mendengar sudut pandang yang berbeda. Kamu melihatnya bagaimana?", "Bisa jadi, bah. Apa yang membuatmu berpikir begitu?"]);
    return pick(persona === "pria" ? ["Wah, menarik. Cerita sedikit lagi, bah.", "Oh begitu. Aku mendengarkan.", "Adih, aku belum begitu paham maksudmu. Bisa ceritakan sedikit lagi?"] : ["Wah, aku penasaran. Ceritakan sedikit lagi, ya.", "Oh begitu. Aku mendengarkan, kok.", "Hmm, aku belum menangkap maksudmu. Bisa jelaskan sedikit lagi?"]);
  }
  const entry = selectEntry(entries, turns);
  if (!entry) {
    return pick(persona === "pria" ? ["Adih, aku kurang tahu soal itu. Kau pernah dengar ceritanya?", "Wah, itu menarik. Aku belum yakin kisahnya bagaimana. Kau tahu sedikit?", "Aku belum pernah dengar soal itu. Memangnya bagaimana ceritanya?", "Kalau soal itu aku kurang paham bah. Ada cerita yang pernah kau dengar?"] : ["Hmm, aku belum yakin soal itu. Kamu pernah dengar kisahnya?", "Wah, aku jadi penasaran. Bisa ceritakan sedikit lagi?", "Aku belum tahu banyak soal itu. Menurutmu bagaimana?", "Adih, aku belum pernah mendengar ceritanya. Kamu tahu dari siapa?"]);
  }
  if (/\b(versi|berbeda|beda|perbedaan)\b/i.test(latest)) {
    const versions = entries.filter((item) => item.variant_group_key === entry.variant_group_key && item.id !== entry.id);
    if (entry.variant_group_key && versions.length) return `Ada beberapa tuturan soal itu. ${[entry, versions[0]].map((item) => conversationalContent(item.content)).join(" ")} Kamu pernah mendengar versi yang mana?`;
  }
  const opening = persona === "pria"
    ? pick(["Ceritanya begini:", "Salah satu tuturan menyebut begini:", "Ada kisah yang menceritakan:"])
    : pick(["Aku pernah membaca kisah begini:", "Salah satu tuturan menceritakan:", "Begini cerita yang kutemukan:"]);
  const source = entry.source_title ? ` Cerita ini dicatat di ${entry.source_title}.` : "";
  const follow = persona === "pria"
    ? pick(["Kamu pernah dengar cerita yang berbeda?", "Bagian mana yang ingin kamu tanyakan lagi?", "Di keluargamu ada tuturan lain?", "Begitu yang tercatat dalam tuturan itu."])
    : pick(["Di keluargamu pernah dengar versi lain?", "Bagian mana yang paling membuatmu penasaran?", "Mau kita bicarakan bagian lainnya?", "Begitu salah satu cerita yang tercatat."]);
  return `${opening} ${conversationalContent(entry.content)}${source} ${follow}`;
}
