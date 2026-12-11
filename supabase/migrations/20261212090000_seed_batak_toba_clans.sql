-- Source-backed, repeatable first catalog batch. Only catalog rows are upserted;
-- no foundation rows or unrelated catalog data are deleted.
DO $$
DECLARE
  g UUID; s_w UUID; s_u UUID; r RECORD; c UUID;
BEGIN
  INSERT INTO public.ethnic_groups(code,name,description,is_active)
  VALUES ('batak_toba','Batak Toba','Kelompok etnis untuk katalog awal Martarombo.',TRUE)
  ON CONFLICT(code) DO UPDATE SET name=EXCLUDED.name,is_active=TRUE
  RETURNING id INTO g;

  SELECT id INTO s_w FROM public.clan_sources
   WHERE source_url='https://eprints.walisongo.ac.id/id/eprint/15460/1/1702016013-Rosa%20Laba%20Lumban%20Gaol-skripsi%20-%20Gaol.pdf'
   LIMIT 1;
  IF s_w IS NULL THEN
    INSERT INTO public.clan_sources(title,author,publisher,publication_year,source_type,source_url,description,verification_status,is_published)
    VALUES ('Analisis ‘Urf Terhadap Larangan Perkawinan Marga Marpadan pada Adat Batak Toba di Kabupaten Humbang Hasundutan','Rosa Laba Lumban Gaol','Universitas Islam Negeri Walisongo Semarang',2021,'academic','https://eprints.walisongo.ac.id/id/eprint/15460/1/1702016013-Rosa%20Laba%20Lumban%20Gaol-skripsi%20-%20Gaol.pdf','Halaman 39 menyebut contoh marga Batak Toba; digunakan hanya untuk nama yang disebut di sana. Pembahasan padan tidak dimodelkan sebagai rumpun keturunan.','reviewed',TRUE) RETURNING id INTO s_w;
  END IF;
  SELECT id INTO s_u FROM public.clan_sources
   WHERE source_url='https://journal.unj.ac.id/unj/index.php/arif/article/download/43283/16849' LIMIT 1;
  IF s_u IS NULL THEN
    INSERT INTO public.clan_sources(title,author,publisher,publication_year,source_type,source_url,description,verification_status,is_published)
    VALUES ('Kearifan Lokal: Representasi Tradisi Kawin Lari dalam Karya Sastra','Saputra, Angelina, Muhamad, Samosir','Arif: Jurnal Sastra dan Kearifan Lokal, Universitas Negeri Jakarta',2024,'academic','https://journal.unj.ac.id/unj/index.php/arif/article/download/43283/16849','Halaman 246 menyebut nama marga secara eksplisit dalam kelompok yang dibahas; klaim hanya diterapkan pada nama yang dicantumkan.','reviewed',TRUE) RETURNING id INTO s_u;
  END IF;

  FOR r IN SELECT * FROM (VALUES
    ('Ambarita','w'),('Aritonang','w'),('Aruan','w'),('Banjarnahor','w'),('Butarbutar','w'),('Bagariang','w'),('Gultom','w'),('Lumbangaol','w'),('Lumbanbatu','w'),('Lumbantoruan','w'),('Malau','w'),('Manullang','w'),('Manalu','w'),('Manurung','w'),('Nababan','w'),('Nainggolan','w'),('Napitupulu','w'),('Pakpahan','w'),('Pandiangan','w'),('Pasaribu','w'),('Panggabean','w'),('Panjaitan','w'),('Pardede','w'),('Rajagukguk','w'),('Rumapea','w'),('Ritonga','w'),('Sagala','w'),('Samosir','w'),('Siagian','w'),('Siahaan','w'),('Sianturi','w'),('Sianipar','w'),('Sidabutar','w'),('Sidabungke','w'),('Simorangkir','w'),('Simanungkalit','w'),('Simanjuntak','w'),('Simaremare','w'),('Simarmata','w'),('Simbolon','w'),('Sihombing','w'),('Sihite','w'),('Simamora','w'),('Sihotang','w'),('Sitohang','w'),('Situmorang','w'),('Sinambela','w'),('Tamba','w'),('Tambunan','w'),
    ('Baringbing','u'),('Hutagaol','u'),('Pardosi','u'),('Simangunsong','u'),('Silalahi','u'),('Silaen','u'),('Silitonga','u'),('Manurung','u'),('Sitorus','u'),('Tampubolon','u'),('Hutahaean','u'),('Hutajulu','u'),('Hutapea','u'),('Pangaribuan','u'),('Sibarani','u'),('Sibuea','u')
  ) AS x(n,src) LOOP
    INSERT INTO public.clans(ethnic_group_id,name,normalized_name,verification_status,is_active)
    VALUES(g,r.n,lower(regexp_replace(r.n,'[^[:alnum:]]','','g')),'verified',TRUE)
    ON CONFLICT(ethnic_group_id,normalized_name) DO UPDATE SET is_active=TRUE
    RETURNING id INTO c;
    IF NOT EXISTS (SELECT 1 FROM public.clan_verifications WHERE clan_id=c AND source_id=CASE WHEN r.src='w' THEN s_w ELSE s_u END AND claim='Nama marga disebut sebagai contoh Batak Toba dalam sumber yang dirujuk.') THEN
      INSERT INTO public.clan_verifications(clan_id,source_id,claim,verification_status,notes)
      VALUES(c,CASE WHEN r.src='w' THEN s_w ELSE s_u END,'Nama marga disebut sebagai contoh Batak Toba dalam sumber yang dirujuk.','supported','Pernyataan terbatas pada penyebutan nama; tidak menyatakan rumpun atau silsilah.');
    END IF;
  END LOOP;

  INSERT INTO public.clan_aliases(clan_id,alias,normalized_alias,notes)
  SELECT c.id,v.alias,lower(regexp_replace(v.alias,'[^[:alnum:]]','','g')),'Variasi penulisan yang tercantum pada sumber; tidak menyatakan hubungan genealogis.'
  FROM (VALUES ('Butarbutar','Butar-Butar'),('Banjarnahor','Banjar Nahor'),('Lumbantobing','Lumban Tobing'),('Lumbantobing','Tobing'),('Bakkara','Bakara')) v(canonical,alias)
  JOIN public.clans c ON c.ethnic_group_id=g AND c.normalized_name=lower(regexp_replace(v.canonical,'[^[:alnum:]]','','g'))
  WHERE NOT EXISTS(SELECT 1 FROM public.clan_aliases a WHERE a.clan_id=c.id AND a.normalized_alias=lower(regexp_replace(v.alias,'[^[:alnum:]]','','g')));
END $$;
