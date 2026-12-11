-- Public website pages need factual KB material without exposing curator writes.
ALTER TABLE public.kb_entries ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.list_public_kb(p_limit integer DEFAULT 100)
RETURNS TABLE (
  id uuid, entry_key text, title text, topic text, content text,
  ethnic_group_id uuid, subject_clan_id uuid, version_label text,
  variant_group_key text, source_title text, source_url text,
  source_locator text, notes text, updated_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  SELECT e.id, e.entry_key, e.title, e.topic, e.content,
    e.ethnic_group_id, e.subject_clan_id, e.version_label,
    e.variant_group_key, s.title, s.source_url, e.source_locator,
    e.notes, e.updated_at
  FROM public.kb_entries e
  LEFT JOIN public.clan_sources s ON s.id = e.source_id
  WHERE e.is_public
  ORDER BY e.updated_at DESC, e.id
  LIMIT least(greatest(coalesce(p_limit, 100), 1), 500);
$function$;

REVOKE ALL ON FUNCTION public.list_public_kb(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_public_kb(integer) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
