-- Knowledge claims are curated assertions, never inferred catalog relationships.
-- Existing clan_sources and six-puak clans are reused.
CREATE TABLE public.kb_admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.tarombo_people (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name TEXT NOT NULL CHECK (length(btrim(display_name)) > 0),
  clan_id UUID REFERENCES public.clans(id),
  source_id UUID NOT NULL REFERENCES public.clan_sources(id),
  source_locator TEXT NOT NULL CHECK (length(btrim(source_locator)) > 0),
  provenance_note TEXT NOT NULL CHECK (length(btrim(provenance_note)) > 0),
  verification_status TEXT NOT NULL DEFAULT 'unreviewed'
    CHECK (verification_status IN ('unreviewed','supported','disputed','rejected')),
  certainty TEXT NOT NULL DEFAULT 'unknown'
    CHECK (certainty IN ('unknown','low','medium','high')),
  created_by UUID REFERENCES auth.users(id),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.tarombo_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_kind TEXT NOT NULL CHECK (claim_kind IN (
    'ancestry','generation','kinship','clan_relationship','partuturan',
    'dalihan_na_tolu','historical_note','other'
  )),
  statement TEXT NOT NULL CHECK (length(btrim(statement)) > 0),
  subject_person_id UUID REFERENCES public.tarombo_people(id),
  object_person_id UUID REFERENCES public.tarombo_people(id),
  subject_clan_id UUID REFERENCES public.clans(id),
  object_clan_id UUID REFERENCES public.clans(id),
  relationship_label TEXT,
  generation_number INTEGER CHECK (generation_number IS NULL OR generation_number > 0),
  version_label TEXT NOT NULL DEFAULT 'unspecified',
  variant_group_key TEXT,
  source_id UUID NOT NULL REFERENCES public.clan_sources(id),
  source_locator TEXT NOT NULL CHECK (length(btrim(source_locator)) > 0),
  provenance_note TEXT NOT NULL CHECK (length(btrim(provenance_note)) > 0),
  verification_status TEXT NOT NULL DEFAULT 'unreviewed'
    CHECK (verification_status IN ('unreviewed','supported','disputed','rejected')),
  certainty TEXT NOT NULL DEFAULT 'unknown'
    CHECK (certainty IN ('unknown','low','medium','high')),
  created_by UUID REFERENCES auth.users(id),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (subject_person_id IS NOT NULL OR subject_clan_id IS NOT NULL)
);

CREATE TABLE public.tarombo_claim_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id UUID NOT NULL REFERENCES public.tarombo_claims(id) ON DELETE CASCADE,
  source_id UUID NOT NULL REFERENCES public.clan_sources(id),
  source_locator TEXT NOT NULL CHECK (length(btrim(source_locator)) > 0),
  provenance_note TEXT NOT NULL CHECK (length(btrim(provenance_note)) > 0),
  stance TEXT NOT NULL CHECK (stance IN ('supports','conflicts','context')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (claim_id, source_id, source_locator, stance)
);

CREATE INDEX tarombo_people_clan_idx ON public.tarombo_people(clan_id);
CREATE INDEX tarombo_claims_subject_person_idx ON public.tarombo_claims(subject_person_id);
CREATE INDEX tarombo_claims_subject_clan_idx ON public.tarombo_claims(subject_clan_id);
CREATE INDEX tarombo_claims_variant_idx ON public.tarombo_claims(variant_group_key)
  WHERE variant_group_key IS NOT NULL;
CREATE INDEX tarombo_claims_review_idx ON public.tarombo_claims(verification_status, certainty);
CREATE INDEX tarombo_claims_search_idx ON public.tarombo_claims
  USING gin (to_tsvector('simple', statement));
CREATE INDEX tarombo_claim_sources_claim_idx ON public.tarombo_claim_sources(claim_id);
CREATE INDEX tarombo_claim_sources_source_idx ON public.tarombo_claim_sources(source_id);

ALTER TABLE public.kb_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tarombo_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tarombo_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tarombo_claim_sources ENABLE ROW LEVEL SECURITY;

-- Bootstrap curators only through privileged database administration. The
-- normal browser client cannot grant curator access to itself or anyone else.
REVOKE ALL ON public.kb_admins, public.tarombo_people,
  public.tarombo_claims, public.tarombo_claim_sources FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.kb_admins TO authenticated;
CREATE POLICY "curators can see own membership" ON public.kb_admins
  FOR SELECT TO authenticated USING (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tarombo_people,
  public.tarombo_claims, public.tarombo_claim_sources TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.clan_sources TO authenticated;

CREATE POLICY "curators can read all catalog sources" ON public.clan_sources
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  );
CREATE POLICY "curators can add catalog sources" ON public.clan_sources
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  );
CREATE POLICY "curators can update catalog sources" ON public.clan_sources
  FOR UPDATE TO authenticated USING (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  );

CREATE POLICY "curators manage tarombo people" ON public.tarombo_people
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  );
CREATE POLICY "curators manage tarombo claims" ON public.tarombo_claims
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  );
CREATE POLICY "curators manage tarombo claim sources" ON public.tarombo_claim_sources
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.kb_admins a WHERE a.user_id = auth.uid())
  );

-- A supported assertion requires an explicit reviewer and a reviewed primary
-- source. All newly inserted assertions otherwise remain unreviewed.
CREATE FUNCTION public.kb_require_reviewed_source() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $function$
BEGIN
  IF NEW.verification_status = 'supported' THEN
    IF NEW.reviewed_by IS DISTINCT FROM auth.uid() OR NEW.reviewed_at IS NULL THEN
      RAISE EXCEPTION 'Supporting a tarombo assertion requires the current curator and review time.';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.clan_sources s
      WHERE s.id = NEW.source_id AND s.verification_status = 'reviewed'
    ) THEN
      RAISE EXCEPTION 'The primary source must be reviewed first.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;
CREATE TRIGGER tarombo_people_review_guard
  BEFORE INSERT OR UPDATE ON public.tarombo_people
  FOR EACH ROW EXECUTE FUNCTION public.kb_require_reviewed_source();
CREATE TRIGGER tarombo_claims_review_guard
  BEFORE INSERT OR UPDATE ON public.tarombo_claims
  FOR EACH ROW EXECUTE FUNCTION public.kb_require_reviewed_source();

CREATE FUNCTION public.kb_protect_reviewed_source() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $function$
BEGIN
  IF OLD.verification_status = 'reviewed' AND NEW.verification_status <> 'reviewed'
    AND (
      EXISTS (SELECT 1 FROM public.tarombo_people p
              WHERE p.source_id = OLD.id AND p.verification_status = 'supported')
      OR EXISTS (SELECT 1 FROM public.tarombo_claims c
                 WHERE c.source_id = OLD.id AND c.verification_status = 'supported')
    ) THEN
    RAISE EXCEPTION 'Review supported tarombo assertions before changing source status.';
  END IF;
  RETURN NEW;
END;
$function$;
CREATE TRIGGER clan_sources_tarombo_review_guard
  BEFORE UPDATE OF verification_status ON public.clan_sources
  FOR EACH ROW EXECUTE FUNCTION public.kb_protect_reviewed_source();

NOTIFY pgrst, 'reload schema';
