import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { composeReply, needsKnowledge, retrievalTerms, type KnowledgeEntry } from "@/lib/ai/conversation-engine";

type Turn = { role: "user" | "assistant"; content: string };
type Payload = { persona: "pria" | "wanita"; turns: Turn[]; initiate: boolean };
const usage = new Map<string, { stamps: number[]; busy: boolean }>();

function parsePayload(raw: unknown): Payload | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (value.persona !== "pria" && value.persona !== "wanita") return null;
  if (typeof value.initiate !== "boolean" || !Array.isArray(value.turns) || value.turns.length > 24) return null;
  let total = 0;
  const turns: Turn[] = [];
  for (const turn of value.turns) {
    if (!turn || typeof turn !== "object") return null;
    const item = turn as Record<string, unknown>;
    if ((item.role !== "user" && item.role !== "assistant") || typeof item.content !== "string") return null;
    const content = item.content.trim();
    if (!content || content.length > 2000) return null;
    total += content.length;
    if (total > 12000) return null;
    turns.push({ role: item.role, content });
  }
  if (!value.initiate && (turns.length === 0 || turns.at(-1)?.role !== "user")) return null;
  return { persona: value.persona, turns, initiate: value.initiate };
}

function reserveUsage(userId: string) {
  const now = Date.now();
  const current = usage.get(userId) ?? { stamps: [], busy: false };
  current.stamps = current.stamps.filter((stamp) => now - stamp < 60_000);
  if (current.busy || current.stamps.length >= 8 || now - (current.stamps.at(-1) ?? 0) < 3_000) return false;
  current.stamps.push(now);
  current.busy = true;
  usage.set(userId, current);
  if (usage.size > 1000) for (const [id, state] of usage) if (state.stamps.every((stamp) => now - stamp > 60_000) && !state.busy) usage.delete(id);
  return true;
}

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Asal permintaan tidak valid." }, { status: 403, headers });
  }
  if (Number(request.headers.get("content-length") ?? 0) > 16_000) {
    return NextResponse.json({ error: "Permintaan terlalu panjang." }, { status: 413, headers });
  }
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || auth?.claims?.is_anonymous !== true || typeof auth.claims.sub !== "string") {
    return NextResponse.json({ error: "Sesi pengunjung diperlukan." }, { status: 401, headers });
  }
  const userId = auth.claims.sub;
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ error: "Isi percakapan tidak valid." }, { status: 400, headers });
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.byteLength;
    if (size > 16_000) {
      await reader.cancel();
      return NextResponse.json({ error: "Permintaan terlalu panjang." }, { status: 413, headers });
    }
    chunks.push(next.value);
  }
  const raw = new TextDecoder().decode(Buffer.concat(chunks));
  if (raw.length > 16_000) return NextResponse.json({ error: "Permintaan terlalu panjang." }, { status: 413, headers });
  let payload: Payload | null;
  try { payload = parsePayload(JSON.parse(raw)); } catch { payload = null; }
  if (!payload) return NextResponse.json({ error: "Isi percakapan tidak valid." }, { status: 400, headers });

  const { data: profile, error: profileError } = await supabase.from("visitor_profiles")
    .select("clan_id,gender,expires_at").eq("user_id", userId).maybeSingle();
  if (profileError || !profile || !["pria", "wanita"].includes(profile.gender) || new Date(profile.expires_at).getTime() <= Date.now()) {
    return NextResponse.json({ error: "Identitas pengunjung tidak aktif." }, { status: 403, headers });
  }
  const { data: clan } = await supabase.from("clans")
    .select("name,ethnic_group_id").eq("id", profile.clan_id).eq("is_active", true).maybeSingle();
  if (!clan) return NextResponse.json({ error: "Marga tidak tersedia." }, { status: 403, headers });
  const { data: group } = await supabase.from("ethnic_groups")
    .select("name").eq("id", clan.ethnic_group_id).maybeSingle();
  if (!group) return NextResponse.json({ error: "Puak tidak tersedia." }, { status: 403, headers });
  if (!reserveUsage(userId)) return NextResponse.json({ error: "Tunggu sebentar sebelum mengirim lagi." }, { status: 429, headers });

  try {
    const terms = needsKnowledge(payload.turns) ? retrievalTerms(payload.turns, clan.name) : [];
    const { data, error } = terms.length
      ? await supabase.rpc("search_kb_for_visitor", { p_terms: terms, p_limit: 12 })
      : { data: [], error: null };
    if (error) throw error;
    const reply = composeReply({
      turns: payload.turns, persona: payload.persona, initiate: payload.initiate,
      clanName: clan.name, entries: (data ?? []) as KnowledgeEntry[],
    });
    return NextResponse.json({ reply }, { headers });
  } catch {
    return NextResponse.json({ error: "Balasan belum tersedia. Coba lagi sebentar." }, { status: 502, headers });
  } finally {
    const state = usage.get(userId);
    if (state) state.busy = false;
  }
}
