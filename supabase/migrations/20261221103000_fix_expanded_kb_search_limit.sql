-- PostgreSQL parses LEAST/GREATEST as special expressions, not functions in
-- pg_catalog. Correct the newly expanded visitor search without changing its
-- signature, grants, or other retrieval behavior.
DO $migration$
DECLARE
  definition text;
BEGIN
  SELECT pg_catalog.pg_get_functiondef('public.search_kb_for_visitor(text[], integer)'::pg_catalog.regprocedure)
  INTO definition;
  IF definition IS NULL THEN
    RAISE EXCEPTION 'Visitor KB search function is missing';
  END IF;
  definition := pg_catalog.replace(definition, 'pg_catalog.least', 'least');
  definition := pg_catalog.replace(definition, 'pg_catalog.greatest', 'greatest');
  EXECUTE definition;
END;
$migration$;
