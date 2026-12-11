-- Broaden the existing empty claim model into general Knowledge Base entries.
-- Rename operations retain row IDs, foreign keys, privileges, RLS, and indexes.
DROP TRIGGER tarombo_people_review_guard ON public.tarombo_people;
DROP TRIGGER tarombo_claims_review_guard ON public.tarombo_claims;
DROP TRIGGER clan_sources_tarombo_review_guard ON public.clan_sources;
DROP FUNCTION public.kb_require_reviewed_source();
DROP FUNCTION public.kb_protect_reviewed_source();

ALTER TABLE public.tarombo_claims RENAME TO kb_entries;
ALTER TABLE public.tarombo_claim_sources RENAME TO kb_entry_sources;
ALTER TABLE public.kb_entries RENAME COLUMN claim_kind TO topic;
ALTER TABLE public.kb_entries RENAME COLUMN statement TO content;
ALTER TABLE public.kb_entry_sources RENAME COLUMN claim_id TO entry_id;

ALTER TABLE public.kb_entries
  DROP CONSTRAINT tarombo_claims_check,
  DROP CONSTRAINT tarombo_claims_claim_kind_check;
ALTER TABLE public.kb_entries ADD CONSTRAINT kb_entries_topic_check CHECK (topic IN (
  'puak', 'marga', 'history', 'origin', 'custom', 'tarombo', 'ancestor',
  'ancestry', 'generation', 'kinship', 'clan_relationship', 'partuturan',
  'dalihan_na_tolu', 'historical_note', 'other'
));

ALTER TABLE public.kb_entries
  ADD COLUMN ethnic_group_id UUID REFERENCES public.ethnic_groups(id),
  ALTER COLUMN source_id DROP NOT NULL,
  ALTER COLUMN source_locator DROP NOT NULL,
  ALTER COLUMN provenance_note DROP NOT NULL;
ALTER TABLE public.tarombo_people
  ALTER COLUMN source_id DROP NOT NULL,
  ALTER COLUMN source_locator DROP NOT NULL,
  ALTER COLUMN provenance_note DROP NOT NULL;
ALTER TABLE public.kb_entry_sources
  ALTER COLUMN source_locator DROP NOT NULL,
  ALTER COLUMN provenance_note DROP NOT NULL;

CREATE INDEX kb_entries_ethnic_group_idx ON public.kb_entries(ethnic_group_id);

-- Review fields remain optional editorial metadata, not a prerequisite for
-- creating or using an entry. Preserve updated_at without review gating.
CREATE FUNCTION public.kb_touch_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;
CREATE TRIGGER tarombo_people_updated_at
  BEFORE UPDATE ON public.tarombo_people
  FOR EACH ROW EXECUTE FUNCTION public.kb_touch_updated_at();
CREATE TRIGGER kb_entries_updated_at
  BEFORE UPDATE ON public.kb_entries
  FOR EACH ROW EXECUTE FUNCTION public.kb_touch_updated_at();

NOTIFY pgrst, 'reload schema';
