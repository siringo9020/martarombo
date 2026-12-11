CREATE OR REPLACE FUNCTION public.search_kb_for_visitor(p_terms text[], p_limit integer DEFAULT 12)
RETURNS TABLE (
  id uuid, title text, topic text, content text, version_label text,
  variant_group_key text, source_title text, source_url text, notes text,
  score integer
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_clan uuid;
  v_group uuid;
  v_terms text[];
BEGIN
  IF auth.uid() IS NULL OR (auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Anonymous visitor session required' USING ERRCODE = '42501';
  END IF;
  SELECT vp.clan_id, c.ethnic_group_id INTO v_clan, v_group
  FROM public.visitor_profiles vp JOIN public.clans c ON c.id = vp.clan_id
  WHERE vp.user_id = auth.uid() AND vp.expires_at > pg_catalog.now() AND c.is_active;
  IF v_clan IS NULL THEN
    RAISE EXCEPTION 'Active visitor identity required' USING ERRCODE = '42501';
  END IF;
  SELECT pg_catalog.array_agg(t) INTO v_terms FROM (
    SELECT DISTINCT pg_catalog.lower(pg_catalog.btrim(term)) t
    FROM pg_catalog.unnest(p_terms[1:12]) term
    WHERE pg_catalog.length(pg_catalog.btrim(term)) BETWEEN 3 AND 40
      AND term ~ '^[[:alnum:]_ -]+$'
  ) terms;
  RETURN QUERY
  SELECT e.id, e.title, e.topic, e.content, e.version_label,
    e.variant_group_key, s.title, s.source_url, e.notes,
    (SELECT pg_catalog.count(*)::integer FROM pg_catalog.unnest(v_terms) t
     WHERE pg_catalog.strpos(pg_catalog.lower(coalesce(e.title, '')), t) > 0
        OR pg_catalog.strpos(pg_catalog.lower(e.content), t) > 0) * 10
      + CASE WHEN e.subject_clan_id = v_clan THEN 3 ELSE 0 END
      + CASE WHEN e.ethnic_group_id = v_group THEN 1 ELSE 0 END AS score
  FROM public.kb_entries e LEFT JOIN public.clan_sources s ON s.id = e.source_id
  WHERE v_terms IS NOT NULL AND EXISTS (
    SELECT 1 FROM pg_catalog.unnest(v_terms) t
    WHERE pg_catalog.strpos(pg_catalog.lower(coalesce(e.title, '')), t) > 0
       OR pg_catalog.strpos(pg_catalog.lower(e.content), t) > 0)
  ORDER BY 10 DESC, e.created_at DESC
  LIMIT least(greatest(coalesce(p_limit, 12), 1), 16);
END;
$function$;

NOTIFY pgrst, 'reload schema';
