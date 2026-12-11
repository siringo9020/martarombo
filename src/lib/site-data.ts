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

function publicDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function getSiteData() {
  const db = publicDb();
  if (!db) return { puak: [] as Puak[], marga: [] as Marga[], aliases: [] as MargaAlias[], knowledge: [] as Knowledge[] };
  try {
    const [groups, clans, aliases, entries] = await Promise.all([
      db.from("ethnic_groups").select("id,code,name,description").eq("is_active", true).order("name"),
      db.from("clans").select("id,name,ethnic_group_id,description").eq("is_active", true).order("name").limit(1000),
      db.from("clan_aliases").select("id,clan_id,alias").eq("is_active", true).limit(2000),
      db.rpc("list_public_kb", { p_limit: 1000 }),
    ]);
    if (groups.error || clans.error || aliases.error || entries.error) throw new Error("Public content unavailable");
    return {
      puak: (groups.data ?? []) as Puak[],
      marga: (clans.data ?? []) as Marga[],
      aliases: (aliases.data ?? []) as MargaAlias[],
      knowledge: (entries.data ?? []) as Knowledge[],
    };
  } catch {
    return { puak: [] as Puak[], marga: [] as Marga[], aliases: [] as MargaAlias[], knowledge: [] as Knowledge[] };
  }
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
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  const platform = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  return (configured || (platform ? `https://${platform}` : "http://localhost:3000")).replace(/\/$/, "");
}
