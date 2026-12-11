import test from "node:test";
import assert from "node:assert/strict";
import { composeReply, needsKnowledge, retrievalTerms } from "../src/lib/ai/conversation-engine.ts";

const user = (content) => ({ role: "user", content });
const assistant = (content) => ({ role: "assistant", content });
const entry = {
  id: "situmorang", title: "Situmorang dalam Si Raja Lontung", topic: "ancestry",
  content: "Dalam satu tuturan, Tuan Situmorang disebut sebagai putra Si Raja Lontung.",
  version_label: "versi satu", variant_group_key: "situmorang-origin",
  source_title: "Catatan tarombo", source_url: null, notes: null, score: 24,
};
const reply = (turns, persona = "pria", entries = []) => composeReply({ turns, persona, initiate: false, clanName: "Situmorang", entries });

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
});

test("versi tarombo yang berbeda tetap dipisahkan", () => {
  const other = { ...entry, id: "versi-kedua", content: "Versi lain menempatkan Tuan Situmorang pada urutan berbeda." };
  const output = reply([user("Apa ada versi berbeda tentang Situmorang?")], "wanita", [entry, other]);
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
