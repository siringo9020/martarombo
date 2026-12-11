-- Add spelling variants explicitly presented as alternatives in Tarombo Batak.
-- Do not infer lineage or merge clan records across puak.
DO $$
DECLARE s UUID;
BEGIN
  SELECT id INTO s FROM public.clan_sources
   WHERE source_url='https://tarombobatak.com/marga' LIMIT 1;
  IF s IS NULL THEN
    INSERT INTO public.clan_sources(title,author,publisher,source_type,source_url,description,verification_status,is_published)
    VALUES ('Daftar Marga Batak','Tarombo Batak','Tarombo Batak','website','https://tarombobatak.com/marga','Direktori marga per puak; variasi alternatif dicatat sebagai alias sesuai penulisan daftar, bukan sebagai relasi keturunan.','reviewed',TRUE)
    RETURNING id INTO s;
  END IF;
  INSERT INTO public.clan_aliases(clan_id,alias,normalized_alias,notes)
  SELECT c.id,v.alias,lower(regexp_replace(v.alias,'[^[:alnum:]]','','g')),
         'Variasi penulisan alternatif pada direktori Tarombo Batak.'
  FROM (VALUES
    ('batak_toba','Butarbutar','Butar-Butar'),
    ('batak_toba','Bakkara','Bakara'),
    ('batak_toba','Munte','Munthe'),
    ('batak_karo','Karokaro','Karo-karo'),
    ('batak_karo','Milala','Meliala'),
    ('batak_simalungun','Saragih','Seragih'),
    ('batak_pakpak','Berutu','Barutu')
  ) v(code,canonical,alias)
  JOIN public.ethnic_groups eg ON eg.code=v.code
  JOIN public.clans c ON c.ethnic_group_id=eg.id
    AND c.normalized_name=lower(regexp_replace(v.canonical,'[^[:alnum:]]','','g'))
  WHERE NOT EXISTS(SELECT 1 FROM public.clan_aliases a WHERE a.clan_id=c.id AND a.normalized_alias=lower(regexp_replace(v.alias,'[^[:alnum:]]','','g')));
END $$;
