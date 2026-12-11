import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { composeReply, retrievalTerms } from "../src/lib/ai/conversation-engine.ts";

const env = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8")
  .split(/\r?\n/).filter((line) => line && !line.startsWith("#"))
  .map((line) => { const i = line.indexOf("="); return [line.slice(0, i).trim().replace(/^\uFEFF/, ""), line.slice(i + 1).trim().replace(/^['"]|['"]$/g, "")]; }));
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert(url && key, "Public Supabase environment is required");
assert.equal(process.env.KB_TEST_ALLOW_PRODUCTION_WRITE, "1", "This test creates two anonymous Production identities; opt in explicitly");

async function session() {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await db.auth.signInAnonymously();
  assert.ifError(error);
  return db;
}

const [a, b] = await Promise.all([session(), session()]);
const { data: group, error: groupError } = await a.from("ethnic_groups").select("id").eq("code", "batak_toba").single();
assert.ifError(groupError);
const { data: clan, error: clanError } = await a.from("clans").select("id,name").eq("ethnic_group_id", group.id).eq("name", "Situmorang").single();
assert.ifError(clanError);
for (const db of [a, b]) {
  const { error } = await db.rpc("select_clan_and_assign_identity", { p_clan_id: clan.id, p_gender: "pria" });
  assert.ifError(error);
}

async function lookup(db, turns) {
  const terms = retrievalTerms(turns, clan.name);
  const { data, error } = await db.rpc("search_kb_for_visitor", { p_terms: terms, p_limit: 12 });
  assert.ifError(error);
  return data;
}

const first = [{ role: "user", content: "Ceritakan Sipituama Situmorang" }];
const found = await lookup(a, first);
assert(found.some((row) => row.title === "Sipituama dalam tuturan Situmorang"));
const answer = composeReply({ turns: first, persona: "pria", initiate: false, clanName: clan.name, entries: found });
assert.match(answer, /Situmorang Pande/);

const follow = [...first, { role: "assistant", content: answer }, { role: "user", content: "Yang kedua siapa?" }];
const followAnswer = composeReply({ turns: follow, persona: "pria", initiate: false, clanName: clan.name, entries: await lookup(a, follow) });
assert.match(followAnswer, /Lumba Nahor/);

const versions = [{ role: "user", content: "Apa beda versi urutan kelahiran Situmorang?" }];
const versionAnswer = composeReply({ turns: versions, persona: "wanita", initiate: false, clanName: clan.name, entries: await lookup(a, versions) });
assert.match(versionAnswer, /putra tertua/);
assert.match(versionAnswer, /anak kedua/);

const unknown = [{ role: "user", content: "Siapa leluhur marga Zxyqv yang tidak tercatat?" }];
const unknownAnswer = composeReply({ turns: unknown, persona: "wanita", initiate: false, clanName: clan.name, entries: await lookup(b, unknown) });
assert.match(unknownAnswer, /belum/i);
assert.doesNotMatch(unknownAnswer, /adalah putra|keturunan dari/i);

const separate = composeReply({ turns: [{ role: "user", content: "Aku sedang sedih" }], persona: "wanita", initiate: false, clanName: clan.name, entries: [] });
assert.match(separate, /sedih/);
assert.doesNotMatch(separate, /Sipituama|Lumba Nahor/);
assert.notEqual(answer, composeReply({ turns: first, persona: "wanita", initiate: false, clanName: clan.name, entries: found }));

const anonymous = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { error: blocked } = await anonymous.rpc("search_kb_for_visitor", { p_terms: ["situmorang"] });
assert(blocked, "Visitor KB retrieval must reject unauthenticated access");
const { data: directRows, error: directError } = await a.from("kb_entries").select("id").limit(1);
assert.ifError(directError);
assert.equal(directRows.length, 0, "RLS must prevent direct visitor KB reads");

console.log("PASS: seeded Situmorang answer, follow-up, differing versions, unknown topic, persona difference, session isolation, RPC guard, and direct-read RLS");
