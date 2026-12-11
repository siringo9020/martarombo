-- SECURITY DEFINER bypasses table RLS; visitor retrieval must enforce the
-- public flag explicitly while keeping curator-only material inaccessible.
DO $migration$
DECLARE
  definition text;
BEGIN
  SELECT pg_catalog.pg_get_functiondef('public.search_kb_for_visitor(text[], integer)'::pg_catalog.regprocedure)
  INTO definition;
  IF definition IS NULL OR pg_catalog.strpos(definition, 'WHERE v_terms IS NOT NULL AND (') = 0 THEN
    RAISE EXCEPTION 'Unexpected visitor KB function definition';
  END IF;
  definition := pg_catalog.replace(definition,
    'WHERE v_terms IS NOT NULL AND (',
    'WHERE e.is_public AND v_terms IS NOT NULL AND (');
  EXECUTE definition;
END;
$migration$;
