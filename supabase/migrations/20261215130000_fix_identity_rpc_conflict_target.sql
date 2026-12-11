-- The RPC's output column clan_id conflicts with the unqualified ON CONFLICT
-- column target in PL/pgSQL. Target the existing unique constraint explicitly.
DO $migration$
DECLARE
  v_definition TEXT;
  v_fixed_definition TEXT;
  v_original TEXT := 'ON CONFLICT (clan_id, public_number)';
  v_replacement TEXT := 'ON CONFLICT ON CONSTRAINT visitor_profiles_clan_id_public_number_key';
BEGIN
  SELECT pg_catalog.pg_get_functiondef(
    'public.select_clan_and_assign_identity(uuid,text)'::pg_catalog.regprocedure
  ) INTO v_definition;

  IF pg_catalog.strpos(v_definition, v_replacement) > 0 THEN
    RETURN;
  END IF;

  IF pg_catalog.strpos(v_definition, v_original) = 0 THEN
    RAISE EXCEPTION 'Expected identity RPC conflict target was not found.';
  END IF;

  v_fixed_definition := pg_catalog.replace(v_definition, v_original, v_replacement);
  EXECUTE v_fixed_definition;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
