-- Rank source-backed facts ahead of broad catalog introductions when a visitor
-- asks for an ancestor, lineage, relationship, origin, or kinship term.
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
  v_named_clans uuid[];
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
  SELECT pg_catalog.array_agg(c.id) INTO v_named_clans
  FROM public.clans c JOIN public.ethnic_groups g ON g.id = c.ethnic_group_id
  WHERE c.is_active AND g.is_active AND v_terms IS NOT NULL
    AND (pg_catalog.lower(c.name) = ANY(v_terms)
      OR pg_catalog.regexp_split_to_array(pg_catalog.lower(c.name), '[[:space:]]+') <@ v_terms);
  RETURN QUERY
  SELECT e.id, e.title, e.topic, e.content, e.version_label,
    e.variant_group_key, s.title, s.source_url, e.notes,
    ((SELECT pg_catalog.count(*)::integer FROM pg_catalog.unnest(v_terms) t
      WHERE pg_catalog.strpos(pg_catalog.lower(coalesce(e.title, '')), t) > 0) * 12
      + (SELECT pg_catalog.count(*)::integer FROM pg_catalog.unnest(v_terms) t
      WHERE pg_catalog.strpos(pg_catalog.lower(e.content), t) > 0) * 3
      + CASE WHEN e.subject_clan_id = ANY(v_named_clans) THEN 100 ELSE 0 END
      + CASE WHEN e.object_clan_id = ANY(v_named_clans) THEN 45 ELSE 0 END
      + CASE WHEN v_named_clans IS NULL AND e.subject_clan_id IS NULL THEN 15 ELSE 0 END
      + CASE WHEN e.subject_clan_id = v_clan THEN 5 ELSE 0 END
      + CASE WHEN e.ethnic_group_id = v_group THEN 3 ELSE 0 END
      + CASE
          WHEN v_terms && ARRAY['leluhur','nenek','moyang']::text[] AND e.topic = 'ancestor' THEN 45
          WHEN v_terms && ARRAY['tarombo','silsilah','keturunan','generasi']::text[]
            AND e.topic IN ('tarombo','ancestry','generation') THEN 35
          WHEN v_terms && ARRAY['hubungan','kerabat','kekerabatan','padan']::text[]
            AND e.topic = 'clan_relationship' THEN 40
          WHEN v_terms && ARRAY['partuturan','tutur','panggilan']::text[]
            AND e.topic IN ('partuturan','kinship') THEN 35
          WHEN v_terms && ARRAY['asal','usul','sejarah']::text[]
            AND e.topic IN ('origin','history','ancestry','historical_note') THEN 30
          ELSE 0
        END) AS score
  FROM public.kb_entries e LEFT JOIN public.clan_sources s ON s.id = e.source_id
  WHERE v_terms IS NOT NULL AND (
    (v_named_clans IS NOT NULL AND (e.subject_clan_id = ANY(v_named_clans) OR e.object_clan_id = ANY(v_named_clans)))
    OR (v_named_clans IS NULL AND EXISTS (
      SELECT 1 FROM pg_catalog.unnest(v_terms) t
      WHERE pg_catalog.strpos(pg_catalog.lower(coalesce(e.title, '')), t) > 0
        OR pg_catalog.strpos(pg_catalog.lower(e.content), t) > 0)))
  ORDER BY 10 DESC, e.created_at DESC
  LIMIT least(greatest(coalesce(p_limit, 12), 1), 16);
END;
$function$;
REVOKE ALL ON FUNCTION public.search_kb_for_visitor(text[], integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_kb_for_visitor(text[], integer) TO authenticated;
NOTIFY pgrst, 'reload schema';
