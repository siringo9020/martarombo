-- Store visitor gender on the temporary identity profile. Existing profiles
-- remain valid with NULL until the visitor chooses during their next visit.
ALTER TABLE public.visitor_profiles
ADD COLUMN IF NOT EXISTS gender TEXT;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.visitor_profiles'::pg_catalog.regclass
      AND conname = 'visitor_profiles_gender_check'
  ) THEN
    ALTER TABLE public.visitor_profiles
      ADD CONSTRAINT visitor_profiles_gender_check
      CHECK (gender IS NULL OR gender IN ('pria', 'wanita'));
  END IF;
END;
$migration$;

-- Require gender on all new selections and refreshes. Existing active numbers
-- are preserved when a visitor adds a missing gender to their profile.
DROP FUNCTION IF EXISTS public.select_clan_and_assign_identity(UUID);

CREATE FUNCTION public.select_clan_and_assign_identity(
  p_clan_id UUID,
  p_gender TEXT
)
RETURNS TABLE (
  clan_id UUID,
  public_number INTEGER,
  last_seen_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  gender TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id UUID;
  v_now TIMESTAMPTZ;
  v_clan_active BOOLEAN;
  v_public_number INTEGER;
  v_attempt INTEGER;
  v_gender TEXT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL
     OR (auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Anonymous visitor session required.' USING ERRCODE = '42501';
  END IF;

  v_gender := pg_catalog.lower(pg_catalog.btrim(p_gender));
  IF p_clan_id IS NULL OR v_gender IS NULL OR v_gender NOT IN ('pria', 'wanita') THEN
    RAISE EXCEPTION 'A clan and valid gender must be selected.' USING ERRCODE = '22023';
  END IF;

  v_now := pg_catalog.clock_timestamp();
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('martarombo:visitor:' || v_user_id::TEXT, 0)
  );
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('martarombo:clan:' || p_clan_id::TEXT, 0)
  );

  SELECT c.is_active INTO v_clan_active
  FROM public.clans AS c WHERE c.id = p_clan_id;
  IF NOT FOUND OR v_clan_active IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Selected clan is not available.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.visitor_profiles AS vp
  SET last_seen_at = v_now,
      expires_at = v_now + INTERVAL '24 hours',
      gender = v_gender
  WHERE vp.user_id = v_user_id
    AND vp.clan_id = p_clan_id
    AND vp.expires_at > v_now
  RETURNING vp.public_number INTO v_public_number;

  IF FOUND THEN
    RETURN QUERY SELECT p_clan_id, v_public_number, v_now,
                        v_now + INTERVAL '24 hours', v_gender;
    RETURN;
  END IF;

  DELETE FROM public.visitor_profiles AS vp WHERE vp.user_id = v_user_id;
  DELETE FROM public.visitor_profiles AS vp
  WHERE vp.clan_id = p_clan_id AND vp.expires_at <= v_now;

  FOR v_attempt IN 1..900 LOOP
    v_public_number := 100 + pg_catalog.floor(pg_catalog.random() * 900)::INTEGER;
    INSERT INTO public.visitor_profiles
      (user_id, clan_id, public_number, gender, last_seen_at, expires_at)
    VALUES
      (v_user_id, p_clan_id, v_public_number, v_gender, v_now,
       v_now + INTERVAL '24 hours')
    ON CONFLICT (clan_id, public_number) DO NOTHING;

    IF FOUND THEN
      RETURN QUERY SELECT p_clan_id, v_public_number, v_now,
                          v_now + INTERVAL '24 hours', v_gender;
      RETURN;
    END IF;
  END LOOP;

  RAISE EXCEPTION 'No available identity number for this clan.' USING ERRCODE = 'P0001';
END;
$function$;

REVOKE ALL ON FUNCTION public.select_clan_and_assign_identity(UUID, TEXT)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.select_clan_and_assign_identity(UUID, TEXT)
TO authenticated;

NOTIFY pgrst, 'reload schema';
