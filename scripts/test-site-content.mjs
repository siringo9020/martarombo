import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const values = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8")
  .replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.includes("=") && !line.startsWith("#"))
  .map((line) => { const at = line.indexOf("="); return [line.slice(0, at).trim(), line.slice(at + 1).trim().replace(/^['"]|['"]$/g, "")]; }));
const db = createClient(values.NEXT_PUBLIC_SUPABASE_URL, values.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const [groups, clans, aliases, knowledge] = await Promise.all([
  db.from("ethnic_groups").select("id,name").eq("is_active", true),
  db.from("clans").select("id,name").eq("is_active", true).limit(1000),
  db.from("clan_aliases").select("id").eq("is_active", true).limit(2000),
  db.rpc("list_public_kb", { p_limit: 500 }),
]);
for (const result of [groups, clans, aliases, knowledge]) assert.ifError(result.error);
assert.equal(groups.data.length, 6);
assert.equal(clans.data.length, 492);
assert(knowledge.data.length > 0);
console.log(JSON.stringify({ puak: groups.data.length, marga: clans.data.length, aliases: aliases.data.length, knowledge: knowledge.data.length }));
