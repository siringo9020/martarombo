import test from "node:test";
import assert from "node:assert/strict";
import { composeReply, needsKnowledge, retrievalTerms, understandMessage } from "../src/lib/ai/conversation-engine.ts";

const user = (content) => ({ role: "user", content });
const assistant = (content) => ({ role: "assistant", content });
const entry = {
  id: "situmorang", title: "Situmorang dalam Si Raja Lontung", topic: "ancestry",
  content: "Dalam satu tuturan, Tuan Situmorang disebut sebagai putra Si Raja Lontung.",
  version_label: "versi satu", variant_group_key: "situmorang-origin",
  source_title: "Catatan tarombo", source_url: null, notes: null, score: 24,
};
const reply = (turns, persona = "pria", entries = []) => composeReply({ turns, persona, initiate: false, clanName: "Situmorang", entries });
function exchange(messages, message, persona = "pria", entries = []) {
  const turns = [...messages, user(message)];
  const answer = reply(turns, persona, entries);
  return { turns: [...turns, assistant(answer)], answer, intent: understandMessage(turns).intent };
}

test("percakapan aktual: ajakan martarombo, klarifikasi, lalu pertanyaan lokasi AI", () => {
  let chat = exchange([], "Halo");
  assert.equal(chat.intent, "greeting");
  chat = exchange(chat.turns, "Martarombo kita?");
  assert.equal(chat.intent, "tarombo_invite");
  assert.match(chat.answer, /silsilah|marga/i);
  assert.equal(needsKnowledge(chat.turns.slice(0, -1)), false);
  chat = exchange(chat.turns, "Martarombo, saling mengenal silsila");
  assert.equal(chat.intent, "tarombo_clarify");
  assert.match(chat.answer, /saling mengenal silsilah/i);
  chat = exchange(chat.turns, "Kau tinggal dimana?");
  assert.equal(chat.intent, "ai_place");
  assert.match(chat.answer, /tidak (punya tempat tinggal|tinggal di suatu tempat)/i);
  assert.doesNotMatch(chat.answer, /aku tinggal di|oh begitu|aku mendengarkan/i);
});

test("jawaban singkat mengikuti pertanyaan sebelumnya dan asal keluarga", () => {
  let chat = exchange([], "Halo");
  chat = exchange(chat.turns, "Baik");
  assert.match(chat.answer, /Syukurlah/);
  chat = exchange(chat.turns, "Aku orang Situmorang");
  assert.equal(chat.intent, "personal_clan");
  assert.match(chat.answer, /daerah mana/);
  chat = exchange(chat.turns, "Samosir");
  assert.equal(chat.intent, "personal_place");
  assert.match(chat.answer, /Samosir/);
  chat = exchange(chat.turns, "Sudah lama tidak pulang");
  assert.equal(chat.intent, "return_home");
  assert.match(chat.answer, /rindu|pulang kampung/i);
});

test("pernyataan pribadi, pertanyaan AI, dan perpindahan topik dibedakan", () => {
  let chat = exchange([], "Aku baru pindah ke Jakarta");
  assert.equal(chat.intent, "personal_place");
  assert.match(chat.answer, /Jakarta/);
  chat = exchange(chat.turns, "Aku sedang sedih");
  assert.equal(chat.intent, "feeling");
  assert.match(chat.answer, /sedih|mendengarkan|ringan/i);
  chat = exchange(chat.turns, "Kau punya keluarga?");
  assert.equal(chat.intent, "ai_life");
  assert.match(chat.answer, /AI virtual|tidak punya keluarga/i);
  chat = exchange(chat.turns, "Bagaimana tarombo Situmorang?", "pria", [entry]);
  assert.equal(chat.intent, "knowledge");
  assert.match(chat.answer, /Lontung/);
  chat = exchange(chat.turns, "Kau tinggal di mana?");
  assert.equal(chat.intent, "ai_place");
  assert.doesNotMatch(chat.answer, /Lontung/);
});

test("pertanyaan umum tidak dijawab sebagai cerita dan KB kosong tetap alami", () => {
  const unknown = exchange([], "Kamu tahu sejarah marga Tarigan?", "pria", []);
  assert.equal(unknown.intent, "knowledge");
  assert.match(unknown.answer, /belum|kurang tahu/i);
  assert.doesNotMatch(unknown.answer, /data|database|knowledge base/i);
  const general = exchange([], "Kau tahu tentang planet Mars?");
  assert.equal(general.intent, "question");
  assert.match(general.answer, /mars|planet/i);
  assert.doesNotMatch(general.answer, /^Oh begitu\. Aku mendengarkan\./);
  assert.equal(understandMessage([user("Kau tahu siapa Raja Lontung dalam tarombo?")]).intent, "knowledge");
  assert.equal(understandMessage([user("Kau tahu tentang keluarga Situmorang?")]).intent, "knowledge");
  assert.equal(understandMessage([user("Kau dari mana?")]).intent, "ai_place");
});

test("sapaan dan apa kabar dijawab singkat dan hangat", () => {
  assert.match(reply([user("Horas")]), /Horas|Hai/);
  assert.match(reply([user("Apa kabar?")]), /Baik|Sehat/);
  assert.equal(needsKnowledge([user("Apa kabar?")]), false);
});

test("tempat tinggal dan cerita pribadi dibahas sebagai percakapan", () => {
  assert.match(reply([user("Aku sedang di Jakarta.")]), /Jakarta/);
  assert.match(reply([user("Aku sedang sedih hari ini.")]), /sedih|dengarkan|ringan/i);
  assert.match(reply([user("Aku sedang mencari tahu tarombo keluargaku.")]), /Margamu|marga|keluarga/i);
});

test("pesan yang tidak jelas dan pertanyaan KB kosong tidak menampilkan istilah teknis", () => {
  for (const text of ["Blorb glorb", "Kamu tahu sejarah marga yang belum dikenal?"]) {
    const output = reply([user(text)]);
    assert.doesNotMatch(output, /data|knowledge base|bahan|informasi belum tersedia/i);
    assert.match(output, /cerita|paham|tahu|dengar|penasaran|yakin/i);
  }
});

test("pertanyaan Situmorang dan lanjutan memakai KB", () => {
  const first = [user("Bagaimana asal-usul Situmorang?")];
  assert.equal(needsKnowledge(first), true);
  assert.match(reply(first, "pria", [entry]), /Lontung/);
  const next = [...first, assistant(reply(first, "pria", [entry])), user("Lalu bagaimana dengan itu?")];
  assert.equal(needsKnowledge(next), true);
  assert.ok(retrievalTerms(next, "Situmorang").includes("situmorang"));
  assert.match(reply(next, "pria", [entry]), /Lontung/);
  assert.ok(retrievalTerms([user("Kamu tahu sejarah marga ini?")], "Situmorang").includes("situmorang"));
  assert.match(reply([user("Kamu tahu sejarah marga ini?")], "pria", [entry]), /Lontung/);
  assert.equal(needsKnowledge([user("Apa asal-usul margaku?")]), true);
  assert.ok(retrievalTerms([user("Apa asal-usul margaku?")], "Situmorang").includes("situmorang"));
  assert.equal(needsKnowledge([user("Apa saja versi silsilahnya?")]), true);
});

test("versi tarombo yang berbeda tetap dipisahkan", () => {
  const other = { ...entry, id: "versi-kedua", version_label: "versi kedua", content: "Versi lain menempatkan Tuan Situmorang pada urutan berbeda." };
  const profile = { ...entry, id: "profil", title: "Profil Situmorang", topic: "marga", variant_group_key: null, score: 100 };
  const output = reply([user("Apa ada versi berbeda tentang Situmorang?")], "wanita", [profile, entry, other]);
  assert.match(output, /putra Si Raja Lontung/);
  assert.match(output, /urutan berbeda/);
});

test("konteks beberapa pesan mengingat marga dan tempat tanpa menanya ulang", () => {
  const turns = [user("Aku orang Situmorang"), assistant("Wah, Situmorang. Dari daerah mana keluargamu?"), user("Samosir")];
  const output = reply(turns);
  assert.match(output, /Samosir/);
  assert.doesNotMatch(output, /dari daerah mana/i);
});

test("persona punya gaya berbeda dan respons berulang bervariasi", () => {
  const male = reply([user("Apa kabar?")], "pria");
  const female = reply([user("Apa kabar?")], "wanita");
  assert.notEqual(male, female);
  const first = reply([user("Horas")]);
  const second = reply([user("Horas"), assistant(first), user("Horas")]);
  assert.notEqual(first, second);
});

test("dua pengunjung dan dua persona memakai riwayat masing-masing", () => {
  const visitorA = [user("Aku orang Situmorang"), assistant("Wah!"), user("Samosir")];
  const visitorB = [user("Aku orang Siregar"), assistant("Wah!"), user("Jakarta")];
  assert.match(reply(visitorA), /Samosir/);
  assert.doesNotMatch(reply(visitorB), /Samosir|Situmorang/);
  assert.notEqual(reply(visitorA, "pria"), reply(visitorA, "wanita"));
});
