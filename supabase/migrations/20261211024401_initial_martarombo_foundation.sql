-- ============================================================
-- MARTAROMBO: INITIAL DATABASE FOUNDATION
-- No persistent chat or AI conversation storage.
-- Temporary visitor identity expires after 24h of inactivity.
-- ============================================================

-- 1. ETHNIC GROUPS
CREATE TABLE public.ethnic_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. CLANS
CREATE TABLE public.clans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ethnic_group_id UUID NOT NULL REFERENCES public.ethnic_groups(id),
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL,
    description TEXT,
    verification_status TEXT NOT NULL DEFAULT 'unverified'
        CHECK (verification_status IN ('unverified', 'under_review', 'verified', 'disputed')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (ethnic_group_id, normalized_name)
);

CREATE INDEX clans_ethnic_group_idx
    ON public.clans(ethnic_group_id);

-- 3. CLAN ALIASES
CREATE TABLE public.clan_aliases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clan_id UUID NOT NULL REFERENCES public.clans(id) ON DELETE CASCADE,
    alias TEXT NOT NULL,
    normalized_alias TEXT NOT NULL,
    notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (clan_id, normalized_alias)
);

CREATE INDEX clan_aliases_normalized_idx
    ON public.clan_aliases(normalized_alias);

-- 4. CLAN SOURCES
CREATE TABLE public.clan_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    author TEXT,
    publisher TEXT,
    publication_year INTEGER,
    source_type TEXT NOT NULL DEFAULT 'other'
        CHECK (source_type IN ('book', 'manuscript', 'archive', 'academic', 'oral_history', 'website', 'other')),
    source_url TEXT,
    description TEXT,
    verification_status TEXT NOT NULL DEFAULT 'unreviewed'
        CHECK (verification_status IN ('unreviewed', 'reviewed', 'rejected')),
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. CLAN VERIFICATIONS
CREATE TABLE public.clan_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clan_id UUID NOT NULL REFERENCES public.clans(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES public.clan_sources(id),
    claim TEXT NOT NULL,
    notes TEXT,
    verification_status TEXT NOT NULL DEFAULT 'unreviewed'
        CHECK (verification_status IN ('unreviewed', 'supported', 'disputed', 'rejected')),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX clan_verifications_clan_idx
    ON public.clan_verifications(clan_id);

-- 6. VISITOR PROFILES
-- One profile per anonymous Supabase Auth user.
-- Public identity = clan name + public_number.
-- The public_number is allocated only by the database function.
CREATE TABLE public.visitor_profiles (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    clan_id UUID NOT NULL REFERENCES public.clans(id),
    public_number INTEGER NOT NULL
        CHECK (public_number BETWEEN 100 AND 999),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (clan_id, public_number)
);

CREATE INDEX visitor_profiles_expiry_idx
    ON public.visitor_profiles(expires_at);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.ethnic_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clan_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clan_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clan_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_profiles ENABLE ROW LEVEL SECURITY;

-- Public catalog: active ethnic groups.
CREATE POLICY "Anyone can read active ethnic groups"
ON public.ethnic_groups
FOR SELECT
TO anon, authenticated
USING (is_active = TRUE);

-- Public catalog: active clans.
CREATE POLICY "Anyone can read active clans"
ON public.clans
FOR SELECT
TO anon, authenticated
USING (is_active = TRUE);

-- Public catalog: active aliases of active clans.
CREATE POLICY "Anyone can read active clan aliases"
ON public.clan_aliases
FOR SELECT
TO anon, authenticated
USING (
    is_active = TRUE
    AND EXISTS (
        SELECT 1
        FROM public.clans AS c
        WHERE c.id = clan_aliases.clan_id
          AND c.is_active = TRUE
    )
);

-- Only published sources can be read publicly.
CREATE POLICY "Anyone can read published clan sources"
ON public.clan_sources
FOR SELECT
TO anon, authenticated
USING (is_published = TRUE);

-- Visitors can only read their own anonymous profile.
CREATE POLICY "Visitors can read their own profile"
ON public.visitor_profiles
FOR SELECT
TO authenticated
USING (
    auth.uid() = user_id
    AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

-- No direct INSERT or UPDATE policies for visitor_profiles.
-- Identity allocation and refresh happen through the RPC below.
-- No public policies for clan_verifications.

-- ============================================================
-- TABLE PRIVILEGES
-- Explicit grants in addition to RLS policies.
-- ============================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

REVOKE ALL ON TABLE
    public.ethnic_groups,
    public.clans,
    public.clan_aliases,
    public.clan_sources,
    public.clan_verifications,
    public.visitor_profiles
FROM anon, authenticated;

GRANT SELECT ON TABLE
    public.ethnic_groups,
    public.clans,
    public.clan_aliases,
    public.clan_sources
TO anon, authenticated;

GRANT SELECT ON TABLE public.visitor_profiles
TO authenticated;

-- ============================================================
-- 7. SECURE IDENTITY ALLOCATION AND ACTIVITY REFRESH
-- ============================================================

CREATE OR REPLACE FUNCTION public.select_clan_and_assign_identity(
    p_clan_id UUID
)
RETURNS TABLE (
    clan_id UUID,
    public_number INTEGER,
    last_seen_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ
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
BEGIN
    -- Require an authenticated anonymous Supabase user.
    v_user_id := auth.uid();

    IF v_user_id IS NULL
       OR (auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'true'
    THEN
        RAISE EXCEPTION 'Anonymous visitor session required.'
            USING ERRCODE = '42501';
    END IF;

    IF p_clan_id IS NULL THEN
        RAISE EXCEPTION 'A clan must be selected.'
            USING ERRCODE = '22023';
    END IF;

    v_now := pg_catalog.clock_timestamp();

    -- Serialize requests for the same visitor.
    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'martarombo:visitor:' || v_user_id::TEXT,
            0
        )
    );

    -- Serialize number allocation for the selected clan.
    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'martarombo:clan:' || p_clan_id::TEXT,
            0
        )
    );

    -- Verify that the selected clan exists and is active.
    SELECT c.is_active
    INTO v_clan_active
    FROM public.clans AS c
    WHERE c.id = p_clan_id;

    IF NOT FOUND OR v_clan_active IS DISTINCT FROM TRUE THEN
        RAISE EXCEPTION 'Selected clan is not available.'
            USING ERRCODE = '22023';
    END IF;

    -- Reuse the visitor's existing identity if it is still active
    -- and belongs to the selected clan. Refresh its 24-hour expiry.
    UPDATE public.visitor_profiles AS vp
    SET
        last_seen_at = v_now,
        expires_at = v_now + INTERVAL '24 hours'
    WHERE vp.user_id = v_user_id
      AND vp.clan_id = p_clan_id
      AND vp.expires_at > v_now
    RETURNING vp.public_number INTO v_public_number;

    IF FOUND THEN
        RETURN QUERY
        SELECT
            p_clan_id,
            v_public_number,
            v_now,
            v_now + INTERVAL '24 hours';
        RETURN;
    END IF;

    -- Remove this visitor's previous or expired identity.
    DELETE FROM public.visitor_profiles AS vp
    WHERE vp.user_id = v_user_id;

    -- Reclaim expired numbers belonging to the selected clan.
    DELETE FROM public.visitor_profiles AS vp
    WHERE vp.clan_id = p_clan_id
      AND vp.expires_at <= v_now;

    -- Allocate a free random number from 100 to 999.
    -- The clan advisory lock prevents simultaneous allocations
    -- by this function from choosing the same available number.
    FOR v_attempt IN 1..900 LOOP
        v_public_number :=
            100 + pg_catalog.floor(pg_catalog.random() * 900)::INTEGER;

        INSERT INTO public.visitor_profiles (
            user_id,
            clan_id,
            public_number,
            last_seen_at,
            expires_at
        )
        VALUES (
            v_user_id,
            p_clan_id,
            v_public_number,
            v_now,
            v_now + INTERVAL '24 hours'
        )
        ON CONFLICT (clan_id, public_number) DO NOTHING;

        IF FOUND THEN
            RETURN QUERY
            SELECT
                p_clan_id,
                v_public_number,
                v_now,
                v_now + INTERVAL '24 hours';
            RETURN;
        END IF;
    END LOOP;

    RAISE EXCEPTION 'No available identity number for this clan.'
        USING ERRCODE = 'P0001';
END;
$function$;

-- Only authenticated users may invoke the identity RPC.
REVOKE ALL ON FUNCTION
    public.select_clan_and_assign_identity(UUID)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
    public.select_clan_and_assign_identity(UUID)
TO authenticated;

-- ============================================================
-- END OF INITIAL FOUNDATION
-- No persistent messages, chat history, or AI conversation tables.
-- ============================================================
