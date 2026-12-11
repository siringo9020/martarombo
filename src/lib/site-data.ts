import { createClient } from "@supabase/supabase-js";

export type Puak = { id: string; code: string; name: string; description: string | null };
export type Marga = { id: string; name: string; ethnic_group_id: string; description: string | null };
export type MargaAlias = { id: string; clan_id: string; alias: string };
export type Knowledge = {
  id: string; entry_key: string | null; title: string | null; topic: string;
  content: string; ethnic_group_id: string | null; subject_clan_id: string | null;
  version_label: string; variant_group_key: string | null;
  source_title: string | null; source_url: string | null; source_locator: string | null;
  notes: string | null; updated_at: string;
};

const OFFICIAL_SITE_URL = "https://www.martarombo.online";
const PAGE_SIZE = 500;

function publicDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function activeClans(db: NonNullable<ReturnType<typeof publicDb>>): Promise<Marga[]> {
  const all: Marga[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db.from("clans")
      .select("id,name,ethnic_group_id,description").eq("is_active", true)
      .order("id").range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const page = (data ?? []) as Marga[];
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
  }
}

async function publicKnowledge(db: NonNullable<ReturnType<typeof publicDb>>): Promise<Knowledge[]> {
  const all: Knowledge[] = [];
  let after: string | null = null;
  for (;;) {
    const { data, error } = await db.rpc("list_public_kb_page", { p_after: after, p_limit: PAGE_SIZE });
    if (error) throw error;
    const page = (data ?? []) as Knowledge[];
    all.push(...page);
    if (page.length < PAGE_SIZE) return all.sort((a, b) => b.updated_at.localeCompare(a.updated_at) || a.id.localeCompare(b.id));
    after = page.at(-1)!.id;
  }
}

export async function getSiteData() {
  const db = publicDb();
  if (!db) return { puak: [] as Puak[], marga: [] as Marga[], aliases: [] as MargaAlias[], knowledge: [] as Knowledge[] };
  try {
    const [groups, clans, aliases, entries] = await Promise.all([
      db.from("ethnic_groups").select("id,code,name,description").eq("is_active", true).order("name"),
      activeClans(db),
      db.from("clan_aliases").select("id,clan_id,alias").eq("is_active", true).limit(2000),
      publicKnowledge(db),
    ]);
    if (groups.error || aliases.error) throw new Error("Public content unavailable");
    return {
      puak: (groups.data ?? []) as Puak[],
      marga: clans.sort((a, b) => a.name.localeCompare(b.name)),
      aliases: (aliases.data ?? []) as MargaAlias[],
      knowledge: entries,
    };
  } catch {
    return { puak: [] as Puak[], marga: [] as Marga[], aliases: [] as MargaAlias[], knowledge: [] as Knowledge[] };
  }
}

export async function getSitemapData() {
  const db = publicDb();
  if (!db) return { puak: [] as Puak[], marga: [] as Marga[], knowledge: [] as Knowledge[] };
  const [groups, clans, entries] = await Promise.allSettled([
    db.from("ethnic_groups").select("id,code,name,description").eq("is_active", true).order("name"),
    activeClans(db),
    publicKnowledge(db),
  ]);
  const puak = groups.status === "fulfilled" && !groups.value.error ? (groups.value.data ?? []) as Puak[] : [];
  const marga = clans.status === "fulfilled" && puak.length ? clans.value : [];
  const knowledge = entries.status === "fulfilled" ? entries.value : [];
  return { puak, marga, knowledge };
}

export function slugify(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function puakSlug(group: Puak) { return group.code.replaceAll("_", "-"); }
export function knowledgeSlug(entry: Knowledge) { return entry.entry_key ?? `${slugify(entry.title || entry.topic)}-${entry.id.slice(0, 8)}`; }
export function margaSlug(clan: Marga, all: Marga[], puak: Puak[]) {
  const same = all.filter((item) => slugify(item.name) === slugify(clan.name));
  if (same.length === 1) return slugify(clan.name);
  return `${slugify(clan.name)}-${puak.find((item) => item.id === clan.ethnic_group_id)?.code.replace("batak_", "") ?? clan.id.slice(0, 8)}`;
}

export function siteUrl() {
  return OFFICIAL_SITE_URL;
}
