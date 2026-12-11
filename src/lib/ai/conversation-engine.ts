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
  const followUp = /\b(ini|itu|tadi|mereka|dia|maksudnya|lalu|terus|cabangnya|anaknya|versinya|yang ke|yang pertama|yang kedua|yang ketiga|yang keempat|yang kelima|yang keenam|yang ketujuh|nomor|margaku|taromboku|silsilahku|leluhurku)\b/i.test(latest) || words(latest).length === 0;
  const focus = followUp ? `${latest} ${previous}` : latest;
  const selected = [...new Set(words(focus))];
  if (/\b(sipituama|sipitu ama|pitu ama)\b/i.test(focus)) selected.unshift("sipituama");
  if (/\b(dalihan|hula.hula|dongan|boru)\b/i.test(focus)) selected.unshift("dalihan");
  if (/\b(tarombo|silsilah|leluhur|keturunan|cabang)\b/i.test(focus) && !selected.includes("tarombo")) selected.push("tarombo");
  const statedClan = turns.filter((turn) => turn.role === "user").map((turn) => turn.content.match(/\b(?:aku|saya)\s+(?:orang|marga|bermarga)\s+([\p{L}-]+)/iu)?.[1]).filter(Boolean).at(-1);
  if (followUp && !selected.includes((statedClan ?? clanName).toLowerCase())) selected.unshift((statedClan ?? clanName).toLowerCase());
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

const culture = /\b(marga|margaku|tarombo|taromboku|silsilah|silsilahku|silsilahnya|leluhur|leluhurku|keturunan|puak|batak|dalihan|partuturan|adat|situmorang|sipitu\s?ama|lontung|siringo|sitohang|hula.hula)\b/i;
const question = /\b(apa|apakah|siapa|bagaimana|gimana|kenapa|mengapa|asal|sejarah|cerita|jelaskan|tahu|hubungan|versi|urutan|anak|cabang)\b|\?/i;

type MessageIntent =
  | "greeting" | "wellbeing" | "identity" | "ai_place" | "ai_life"
  | "tarombo_invite" | "tarombo_clarify" | "personal_clan" | "personal_place"
  | "return_home" | "feeling" | "thanks" | "knowledge" | "question"
  | "story" | "clarify";

type Understanding = { intent: MessageIntent; text: string; place?: string; clan?: string; topic?: string };

function normalize(text: string): string {
  return text.normalize("NFKC").trim()
    .replace(/\bsilsila\b/gi, "silsilah")
    .replace(/\bdimana\b/gi, "di mana")
    .replace(/\bgmn\b/gi, "gimana")
    .replace(/\byg\b/gi, "yang")
    .replace(/\bdr\b/gi, "dari")
    .replace(/\btaromboh\b/gi, "tarombo");
}

function recentTopic(turns: Turn[]): "tarombo" | "personal" | null {
  const recent = turns.slice(0, -1).slice(-6);
  for (const turn of [...recent].reverse()) {
    if (turn.role !== "user") continue;
    const text = normalize(turn.content);
    if (/\b(martarombo|tarombo|silsilah|marga|dalihan|puak|situmorang)\b/i.test(text)) return "tarombo";
    if (/\b(tinggal|pindah|pulang|kerja|kuliah|sedih|kabar)\b/i.test(text)) return "personal";
  }
  return null;
}

function lastAssistantTurn(turns: Turn[]): string {
  return [...turns].reverse().find((turn) => turn.role === "assistant")?.content ?? "";
}

export function understandMessage(turns: Turn[]): Understanding {
  const text = normalize(lastUserTurn(turns));
  const lower = text.toLowerCase();
  const lastAssistant = normalize(lastAssistantTurn(turns));
  const prior = previousUserTurns(turns).slice(-3).join(" ");
  if (/^(horas|halo|hai|hei|pagi|siang|malam|selamat pagi)[! .]*$/i.test(text)) return { intent: "greeting", text };
  if (/\b(apa kabar|gimana kabar|bagaimana kabar|kabarmu)\b/i.test(text)) return { intent: "wellbeing", text };
  if (/\b(?:kamu|kau|anda|dirimu)\s+(?:itu\s+)?(?:ai|bot|manusia|siapa)\b|\bsiapa\s+(?:sebenarnya\s+)?(?:kamu|kau|dirimu)\b|\b(?:ai|bot|manusia)\s+(?:atau\s+)?(?:kamu|kau|dirimu)\b/i.test(text)) return { intent: "identity", text };
  if (/\b(kamu|kau|anda|dirimu)\b.{0,25}\b(tinggal|rumah|berada)\b.{0,15}\b(di mana|mana)|\b(kamu|kau|dirimu)\s+(?:asal|dari)\s+mana\b|\b(di mana|mana)\b.{0,20}\b(kamu|kau|dirimu)\b.{0,10}\b(tinggal|rumah|berada)/i.test(text)) return { intent: "ai_place", text };
  if (/\b(kamu|kau|anda|dirimu)\b.{0,25}\b(punya keluarga|memiliki keluarga|keluargamu|keluarga sendiri|ayahmu|ibumu|orang tuamu|anakmu|pengalamanmu|lahir|pekerjaanmu|kerja apa|bekerja di mana|pernah\s+(?:makan|tidur|pergi|ke))\b/i.test(text)) return { intent: "ai_life", text };
  if (/\b(apa itu|apa maksud|artinya)\b.{0,20}\bmartarombo\b/i.test(text)) return { intent: "tarombo_clarify", text };
  if (/\b(martarombo|silsilah|tarombo)\b/i.test(text) && /\b(saling|maksud|artinya|mengenal|kenal)\b/i.test(text) && /\b(martarombo|tarombo|silsilah)\b/i.test(prior)) return { intent: "tarombo_clarify", text };
  if (/\bmartarombo\b/i.test(text) && /\b(kita|yuk|ayo|saling)\b|\?/i.test(text)) return { intent: "tarombo_invite", text };
  if (/\b(terima kasih|makasih|thanks|trims)\b/i.test(text) && text.length < 80) return { intent: "thanks", text };
  const clan = text.match(/\b(?:aku|saya|keluargaku|keluarga saya)\s+(?:orang|bermarga|marga)\s+([\p{L}-]+)/iu)?.[1];
  if (clan && !/\?/.test(text)) return { intent: "personal_clan", text, clan };
  const statedPlace = text.match(/\b(?:aku|saya|kami|keluargaku|keluarga saya)\b.{0,35}\b(?:di|dari|asal|tinggal di|pindah ke)\s+([\p{Lu}][\p{L}-]+(?:\s+[\p{Lu}][\p{L}-]+){0,2})/iu)?.[1];
  const shortPlace = (/\b(daerah mana|asal mana|dari mana|tinggal di mana)\b/i.test(lastAssistant) || /\b(?:aku|saya)\s+(?:orang|marga|bermarga)\s+[\p{L}-]+/iu.test(prior)) && /^([\p{Lu}][\p{L}-]+(?:\s+[\p{Lu}][\p{L}-]+){0,2})[!. ]*$/u.test(text)
    ? text.replace(/[!. ]+$/, "") : undefined;
  if ((statedPlace || shortPlace) && !/\?/.test(text)) return { intent: "personal_place", text, place: statedPlace ?? shortPlace };
  if (/\b(pulang|kampung|rindu|kangen)\b/i.test(text) && (/\b(pulang kampung|kampung)\b/i.test(lastAssistant) || /\b(sudah lama|lama tidak|belum)\b/i.test(text))) return { intent: "return_home", text };
  if (/\b(capek|lelah|sedih|kesal|senang|bahagia|kangen|cemas|khawatir)\b/i.test(text) && !culture.test(text)) return { intent: "feeling", text };
  if (/\b(mencari|menelusuri|ingin tahu)\b.{0,35}\b(tarombo|silsilah|keluarga)\b/i.test(text) && !/\?/.test(text)) return { intent: "tarombo_invite", text };
  if (culture.test(text) && (question.test(text) || /\b(terangkan|jelasin|jelaskeun|sebutkan|gimana|ceritain)\b/i.test(text))) return { intent: "knowledge", text, topic: "tarombo" };
  if (recentTopic(turns) === "tarombo" && /\b(itu|tadi|anaknya|cabangnya|versinya|urutannya|lanjut|terus|lalu)\b/i.test(text) && (question.test(text) || /\?/.test(text))) return { intent: "knowledge", text, topic: "tarombo" };
  if (/\?|\b(apa|apakah|siapa|bagaimana|gimana|kenapa|mengapa|kapan|berapa|di mana|mana)\b/i.test(text)) return { intent: "question", text };
  if (/\b(aku|saya|kami)\b/i.test(text) || /\b(kerja|kuliah|sekolah|pindah|jalan|liburan)\b/i.test(text)) return { intent: "story", text };
  return { intent: "clarify", text, topic: lower.includes("martarombo") ? "tarombo" : undefined };
}

function previousUserTurns(turns: Turn[]): string[] {
  return turns.filter((turn) => turn.role === "user").slice(0, -1).map((turn) => turn.content);
}

function personalContext(turns: Turn[], clanName: string) {
  const userText = turns.filter((turn) => turn.role === "user").map((turn) => turn.content);
  const clan = [...userText].reverse().map((text) => text.match(/\b(?:aku|saya|keluargaku|keluarga saya)\s+(?:orang|bermarga|marga)\s+([\p{L}-]+)/iu)?.[1]).find(Boolean) ?? clanName;
  return { clan };
}

export function needsKnowledge(turns: Turn[]): boolean {
  return understandMessage(turns).intent === "knowledge";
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
  const understanding = understandMessage(turns);
  if (initiate) {
    const earlier = turns.filter((turn) => turn.role === "user").at(-1)?.content;
    if (earlier) return persona === "pria"
      ? `Tadi kamu sempat cerita soal ${earlier.slice(0, 65)}. Masih ingin melanjutkannya?`
      : `Aku ingat kamu cerita soal ${earlier.slice(0, 65)}. Ada bagian lain yang ingin kamu bagi?`;
    return persona === "pria"
      ? `Horas, ${clanName}. Apa kabar? Ada cerita yang ingin kamu bagi?`
      : `Horas! Senang bisa berkenalan. Hari ini kamu ingin ngobrol soal apa?`;
  }
  if (understanding.intent === "identity") return "Aku teman ngobrol virtual di Martarombo. Aku bisa membantu membahas tarombo dan mendengarkan ceritamu.";
  if (understanding.intent === "ai_place") return persona === "pria"
    ? "Aku tidak punya tempat tinggal seperti manusia, bah. Aku hadir di Martarombo untuk menemanimu berbincang."
    : "Aku tidak tinggal di suatu tempat seperti manusia. Aku hadir di Martarombo dan senang menemanimu ngobrol.";
  if (understanding.intent === "ai_life") return "Aku AI virtual di Martarombo, jadi tidak punya keluarga atau pengalaman hidup seperti manusia. Tapi kalau kau ingin cerita tentang pengalamanmu, aku mendengarkan.";
  if (understanding.intent === "tarombo_invite") return /\b(mencari|menelusuri|ingin tahu)\b/i.test(understanding.text)
    ? `Wah, menarik. Kita bisa mulai dari margamu${context.clan !== clanName ? `, ${context.clan}` : ""} dan asal keluarga. Bagian mana yang sedang kau cari?`
    : "Horas, martarombo kita! Mau saling mengenal silsilah keluarga? Margamu apa?";
  if (understanding.intent === "tarombo_clarify") return "Iya, martarombo itu saling mengenal silsilah dan hubungan keluarga. Kalau mau, kita mulai dari margamu dan asal keluargamu, bah.";
  if (understanding.intent === "personal_clan") return `Horas, ${understanding.clan}! Dari daerah mana keluargamu?`;
  if (understanding.intent === "personal_place" && understanding.place) {
    const place = understanding.place;
    const fromFamily = /\b(daerah mana|asal mana|dari mana)\b/i.test(lastAssistantTurn(turns)) || /\b(keluargaku|keluarga saya)\b/i.test(understanding.text)
      || (understanding.text.trim().replace(/[!.]$/, "") === place && previousUserTurns(turns).some((turn) => /\b(?:aku|saya)\s+(?:orang|marga|bermarga)\s+[\p{L}-]+/iu.test(turn)));
    return fromFamily
      ? pick(persona === "pria" ? [`Oh, ${place} rupanya. Masih sering pulang kampung?`, `Keluargamu dari ${place}, ya. Ada cerita keluarga dari sana?`] : [`Wah, ${place}. Masih sering pulang kampung, bah?`, `Oh, keluargamu dari ${place}. Ada kisah yang ingin kamu ceritakan?`])
      : pick(persona === "pria" ? [`Oh, sekarang di ${place} rupanya. Sudah lama di sana?`, `${place}, ya. Bagaimana rasanya tinggal di sana?`] : [`Wah, sekarang di ${place}, ya. Betah di sana?`, `Oh, ${place}. Semoga nyaman tinggal di sana.`]);
  }
  if (understanding.intent === "return_home") return pick([
    "Pasti ada rasa rindu juga, ya. Sudah lama sekali tidak pulang?",
    "Adih, sudah lama tak pulang kampung rupanya. Apa yang paling kau rindukan?",
  ]);
  if (understanding.intent === "question") {
    const topic = words(understanding.text).filter((word) => !["kau", "dimana", "mana", "menurutmu", "kira", "tadi"].includes(word)).slice(0, 3).join(" ");
    return topic
      ? pick([`Kalau soal ${topic}, aku belum yakin jawabannya. Bagian mana yang ingin kau tahu?`, `Hmm, soal ${topic} aku belum cukup tahu. Kau pernah dengar sesuatu tentang itu?`])
      : "Hmm, maksudmu bagian yang mana, bah? Ceritakan sedikit supaya aku bisa mengikuti.";
  }
  if (understanding.intent === "clarify" && /\b(apa kabar|kabarmu)\b/i.test(lastAssistantTurn(turns))) {
    if (/\b(baik|sehat|lumayan|oke|ok)\b/i.test(understanding.text)) return "Syukurlah. Ada yang ingin kau ceritakan hari ini?";
    if (/\b(kurang|buruk|tidak baik|gak baik|nggak baik)\b/i.test(understanding.text)) return "Adih, semoga segera lebih ringan. Kalau mau cerita, aku mendengarkan.";
  }
  if (understanding.intent === "clarify" && recentTopic(turns) === "tarombo") return "Kalau soal tarombo, mau mulai dari marga atau asal keluargamu?";
  if (understanding.intent === "story" && /\b(pindah|kerja|kuliah|sekolah|liburan)\b/i.test(understanding.text)) return pick([
    "Oh begitu, ada perubahan baru rupanya. Bagaimana rasanya buatmu?",
    "Wah, ceritakan sedikit lagi. Bagian mana yang paling berkesan?",
  ]);
  if (/\b(kamu|dirimu|anda)\b.*\b(ai|bot|manusia)\b|\b(ai|bot|manusia)\b.*\b(kamu|dirimu)\b/i.test(latest)) {
    return "Aku anggota virtual di Martarombo, bukan orang sungguhan. Tapi aku bisa menemani ngobrol dari pengetahuan yang tersedia di sini. Kamu tadi ingin membahas apa?";
  }
  if (/^(horas|halo|hai|hei|selamat pagi|pagi|malam|siang)[! .]*$/i.test(latest.trim())) {
    return pick(persona === "pria" ? ["Horas! Apa kabar?", "Horas bah! Lagi ingin ngobrol soal apa?", "Hai! Senang bertemu di sini."] : ["Horas! Apa kabarmu hari ini?", "Hai! Senang kamu menyapa.", "Horas, semoga harimu menyenangkan. Lagi apa?"]);
  }
  if (/\b(apa kabar|gimana kabar|bagaimana kabar|kabarmu|sehat kah|sehat\?)\b/i.test(latest)) {
    return pick(persona === "pria" ? ["Baik bah, siap ngobrol! Kau sendiri bagaimana?", "Baik, terima kasih sudah bertanya. Hari ini kau bagaimana?", "Senang bisa ngobrol. Kau apa kabar?"] : ["Baik, makasih sudah menanyakan. Kamu sendiri bagaimana?", "Baik kok! Senang bisa ngobrol denganmu.", "Baik, bah. Semoga harimu juga menyenangkan."]);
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
    const groups = new Map<string, KnowledgeEntry[]>();
    for (const item of entries) {
      if (!item.variant_group_key) continue;
      groups.set(item.variant_group_key, [...(groups.get(item.variant_group_key) ?? []), item]);
    }
    for (const group of groups.values()) {
      const alternatives = group.filter((item, index) => group.findIndex((candidate) => candidate.version_label === item.version_label) === index);
      if (alternatives.length >= 2) return `Ada beberapa tuturan soal itu. ${alternatives.slice(0, 2).map((item) => conversationalContent(item.content)).join(" ")} Kamu pernah mendengar versi yang mana?`;
    }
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
