-- A stable, paged public read for sitemap and detail pages. The existing
-- list_public_kb RPC stays available; only published rows leave this function.
CREATE FUNCTION public.list_public_kb_page(p_after uuid DEFAULT NULL, p_limit integer DEFAULT 500)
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
  WHERE e.is_public AND (p_after IS NULL OR e.id > p_after)
  ORDER BY e.id
  LIMIT least(greatest(coalesce(p_limit, 500), 1), 500);
$function$;
REVOKE ALL ON FUNCTION public.list_public_kb_page(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_public_kb_page(uuid, integer) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
