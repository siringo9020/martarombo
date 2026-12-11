-- Additive KB fields and a bounded, read-only visitor retrieval function.
ALTER TABLE public.kb_entries ADD COLUMN IF NOT EXISTS entry_key text;
ALTER TABLE public.kb_entries ADD COLUMN IF NOT EXISTS title text;
ALTER TABLE public.kb_entries ADD COLUMN IF NOT EXISTS notes text;
CREATE UNIQUE INDEX IF NOT EXISTS kb_entries_entry_key_idx ON public.kb_entries(entry_key) WHERE entry_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS kb_entries_title_search_idx ON public.kb_entries USING gin (to_tsvector('simple', coalesce(title, '')));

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
  RETURN QUERY
  SELECT e.id, e.title, e.topic, e.content, e.version_label,
    e.variant_group_key, s.title, s.source_url, e.notes,
    (SELECT pg_catalog.count(*)::integer FROM pg_catalog.unnest(v_terms) t
     WHERE pg_catalog.strpos(pg_catalog.lower(coalesce(e.title, '')), t) > 0
        OR pg_catalog.strpos(pg_catalog.lower(e.content), t) > 0) * 10
      + CASE WHEN e.subject_clan_id = v_clan THEN 3 ELSE 0 END
      + CASE WHEN e.ethnic_group_id = v_group THEN 1 ELSE 0 END AS score
  FROM public.kb_entries e LEFT JOIN public.clan_sources s ON s.id = e.source_id
  WHERE v_terms IS NOT NULL AND EXISTS (
    SELECT 1 FROM pg_catalog.unnest(v_terms) t
    WHERE pg_catalog.strpos(pg_catalog.lower(coalesce(e.title, '')), t) > 0
       OR pg_catalog.strpos(pg_catalog.lower(e.content), t) > 0)
  ORDER BY 10 DESC, e.created_at DESC
  LIMIT pg_catalog.least(pg_catalog.greatest(coalesce(p_limit, 12), 1), 16);
END;
$function$;
REVOKE ALL ON FUNCTION public.search_kb_for_visitor(text[], integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_kb_for_visitor(text[], integer) TO authenticated;

-- Existing source metadata is reused and remains optional on entries.
INSERT INTO public.clan_sources (title, author, publisher, source_type, source_url, description)
SELECT v.title, v.author, v.publisher, v.source_type, v.url, v.description
FROM (VALUES
 ('Mengenal Tarombo, Silsilah Keluarga dan Nama Marga di Suku Batak', 'Tim detikSumut', 'detikSumut', 'website', 'https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak', 'Artikel pengantar marga, tarombo, dan tuturan keturunan Raja Lontung.'),
 ('Skripsi Universitas Lampung tentang pemberian marga dalam perkawinan adat Batak Toba', NULL, 'Universitas Lampung', 'academic', 'https://digilib.unila.ac.id/28963/3/SKRIPSI%20TANPA%20BAB%20PEMBAHASAN.pdf', 'Pendahuluan memuat tuturan Sipituama, dikutip dari wawancara dengan Zulkarnaen Situmorang.'),
 ('Mencari Makna Dalam Acara Mangupa-upa di Kalangan Keluarga Etnik Toba', NULL, 'Garuda Kemdikbud', 'academic', 'https://download.garuda.kemdikbud.go.id/article.php?article=3409495&title=Mencari+Makna+Dalam+Acara+Mangupa-upa+Di+Kalangan+Keluarga+Etnik+Toba&val=29915', 'Menguraikan tiga unsur Dalihan Na Tolu dan hubungan perkawinan.'),
 ('Revitalisasi Profesi Partonun Melalui Interaksi Langsung dengan Pembeli Kain Ulos', 'Defri E. Simatupang', 'Garuda Kemdikbud', 'academic', 'https://download.garuda.kemdikbud.go.id/article.php?article=602972&title=Revitalisasi+Profesi+Partonun+Melalui+Interaksi+Langsung+dengan+Pembeli+Kain+Ulos+di+Pematang+Siantar+Studi+Etnoarkeologi+Pendekatan+Simbiosis&val=10223', 'Menguraikan fungsi ulos dalam hubungan hula-hula dan boru.'),
 ('Sitor Situmorang: Poet of Lake Toba', NULL, 'Cornell eCommons', 'academic', 'https://ecommons.cornell.edu/server/api/core/bitstreams/e28260e0-6091-4e6e-ac2f-afb5a2d29d4d/content', 'Memuat versi silsilah Situmorang pada halaman 3; URL rujukan awal berbeda satu segmen dari berkas yang terindeks.'),
 ('Situmorang: Salah satu marga Batak Toba', NULL, 'Katapedia', 'website', 'https://blog.stkippgribl.ac.id/Katapedia/wiki/Situmorang', 'Memuat tuturan Situmorang Sipitu Ama dan versi urutan Tuan Situmorang.')
) v(title, author, publisher, source_type, url, description)
WHERE NOT EXISTS (SELECT 1 FROM public.clan_sources s WHERE s.source_url = v.url);

WITH seed(entry_key, title, topic, content, group_code, clan_name, source_url, locator, version_label, variant_group_key, notes) AS (VALUES
 ('batak-six-puak', 'Enam puak dalam katalog Martarombo', 'puak', 'Katalog Martarombo mencakup Batak Toba, Karo, Simalungun, Pakpak, Angkola, dan Mandailing. Setiap puak memiliki daftar marga sendiri; nama marga yang sama dapat tercatat di lebih dari satu puak.', NULL, NULL, NULL, NULL, 'katalog Martarombo', NULL, 'Berdasarkan tabel ethnic_groups dan clans, bukan klaim satu asal silsilah.'),
 ('puak-toba', 'Batak Toba dalam katalog', 'puak', 'Batak Toba adalah satu dari enam puak dalam katalog Martarombo. Katalog Batak Toba memuat marga Situmorang; entri marga pada katalog tidak dengan sendirinya menjelaskan seluruh garis keturunannya.', 'toba', NULL, NULL, NULL, 'katalog Martarombo', NULL, NULL),
 ('puak-karo', 'Batak Karo dalam katalog', 'puak', 'Batak Karo adalah satu dari enam puak dalam katalog Martarombo. Daftar marga Karo tersimpan terpisah menurut puak agar nama yang sama di puak lain tidak otomatis dianggap satu garis keturunan.', 'karo', NULL, NULL, NULL, 'katalog Martarombo', NULL, NULL),
 ('puak-simalungun', 'Batak Simalungun dalam katalog', 'puak', 'Batak Simalungun adalah satu dari enam puak dalam katalog Martarombo. Katalog marga Simalungun dapat dijelajahi menurut puaknya.', 'simalungun', NULL, NULL, NULL, 'katalog Martarombo', NULL, NULL),
 ('puak-pakpak', 'Batak Pakpak dalam katalog', 'puak', 'Batak Pakpak adalah satu dari enam puak dalam katalog Martarombo. Katalog marga Pakpak dapat dijelajahi menurut puaknya.', 'pakpak', NULL, NULL, NULL, 'katalog Martarombo', NULL, NULL),
 ('puak-angkola', 'Batak Angkola dalam katalog', 'puak', 'Batak Angkola adalah satu dari enam puak dalam katalog Martarombo. Katalog marga Angkola dapat dijelajahi menurut puaknya.', 'angkola', NULL, NULL, NULL, 'katalog Martarombo', NULL, NULL),
 ('puak-mandailing', 'Batak Mandailing dalam katalog', 'puak', 'Batak Mandailing adalah satu dari enam puak dalam katalog Martarombo. Katalog marga Mandailing dapat dijelajahi menurut puaknya.', 'mandailing', NULL, NULL, NULL, 'katalog Martarombo', NULL, NULL),
 ('batak-marga', 'Marga dan tarombo', 'marga', 'Dalam masyarakat Batak, marga merupakan nama kelompok keluarga yang diteruskan antargenerasi. Tarombo adalah penuturan silsilah keluarga atau garis keturunan. Marga yang sama saja tidak cukup untuk menyimpulkan hubungan keluarga dua orang secara spesifik.', NULL, NULL, 'https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak', 'Bagian pembuka', 'artikel detikSumut', NULL, NULL),
 ('lontung-seven', 'Tujuh putra Si Raja Lontung menurut detikSumut', 'tarombo', 'Dalam versi tarombo yang dituturkan artikel detikSumut, Si Raja Lontung memiliki tujuh putra: Tuan Situmorang, Sinaga, Pandiangan, Nainggolan, Simatupang, Aritonang, dan Siregar. Ini adalah tuturan tarombo dalam sumber tersebut, bukan pembuktian silsilah setiap orang bermarga demikian.', 'toba', 'Situmorang', 'https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak', 'Bagian Si Raja Lontung', 'versi detikSumut', 'lontung-descendants', 'Versi lain dapat ditambahkan sebagai entri terpisah.'),
 ('situmorang-lontung', 'Situmorang dalam tuturan Si Raja Lontung', 'ancestry', 'Artikel detikSumut menempatkan Tuan Situmorang sebagai salah satu dari tujuh putra Si Raja Lontung dalam tuturan tarombo Batak Toba. Rincian generasi setelah Tuan Situmorang tidak diberikan oleh artikel ini.', 'toba', 'Situmorang', 'https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak', 'Bagian Si Raja Lontung', 'versi detikSumut', 'situmorang-origin', NULL),
 ('situmorang-cornell', 'Situmorang sebagai putra tertua dalam versi Cornell', 'ancestry', 'Sebuah teks biografis Sitor Situmorang di Cornell eCommons menuturkan Lontung menurunkan Situmorang sebagai putra tertua. Ini adalah versi yang dicatat teks tersebut; sumber lain memiliki urutan yang berbeda.', 'toba', 'Situmorang', 'https://ecommons.cornell.edu/server/api/core/bitstreams/e28260e0-6091-4e6e-ac2f-afb5a2d29d4d/content', 'Halaman 3', 'versi Cornell', 'situmorang-birth-order', NULL),
 ('situmorang-katapedia', 'Situmorang sebagai putra kedua dalam versi Katapedia', 'ancestry', 'Katapedia menuturkan Tuan Situmorang sebagai anak kedua Raja Lontung. Urutan ini berbeda dari versi teks biografis di Cornell eCommons yang menyebut putra tertua.', 'toba', 'Situmorang', 'https://blog.stkippgribl.ac.id/Katapedia/wiki/Situmorang', 'Ringkasan awal', 'versi Katapedia', 'situmorang-birth-order', NULL),
 ('sipituama-interpretation', 'Sipitu Ama sebagai tujuh cicit dalam versi Katapedia', 'tarombo', 'Katapedia menuturkan Sipitu Ama sebagai tujuh cicit Ompu Tuan Situmorang yang kemudian dipanggil sebagai anak dalam cerita adat. Uraian ini menjelaskan mengapa sebutan tujuh anak dan tujuh cicit dapat muncul dalam versi cerita berbeda; hubungan generasi tidak boleh disamakan tanpa konteks sumber.', 'toba', 'Situmorang', 'https://blog.stkippgribl.ac.id/Katapedia/wiki/Situmorang', 'Bagian kisah Sipitu Ama', 'versi Katapedia', 'situmorang-sipituama', NULL),
 ('situmorang-sipituama', 'Sipituama dalam tuturan Situmorang', 'tarombo', 'Pendahuluan skripsi Universitas Lampung menyebut Pomparan Oppu Tuan Situmorang dikenal pula sebagai Sipituama. Sumber itu menyebut tujuh keturunan atau cabang dalam tuturan tersebut: Situmorang Pande, Situmorang Lumba Nahor, Situmorang Suhut Nihuta, Siringo-ringo, Sitohang Uruk, Sitohang Tonga-tonga, dan Sitohang Toruan. Daftar ini dikutip penulis dari wawancara dengan Zulkarnaen Situmorang.', 'toba', 'Situmorang', 'https://digilib.unila.ac.id/28963/3/SKRIPSI%20TANPA%20BAB%20PEMBAHASAN.pdf', 'Pendahuluan, catatan kaki 10', 'tuturan wawancara dalam skripsi', 'situmorang-sipituama', 'Urutan dan istilah cabang mengikuti sumber; jangan disamakan otomatis dengan tujuh putra Lontung.'),
 ('sipituama-pande', 'Situmorang Pande dalam Sipituama', 'tarombo', 'Situmorang Pande disebut sebagai unsur pertama dalam daftar tujuh Sipituama pada pendahuluan skripsi Universitas Lampung.', 'toba', 'Situmorang', 'https://digilib.unila.ac.id/28963/3/SKRIPSI%20TANPA%20BAB%20PEMBAHASAN.pdf', 'Pendahuluan, catatan kaki 10', 'tuturan wawancara dalam skripsi', 'situmorang-sipituama', NULL),
 ('sipituama-lumba-nahor', 'Situmorang Lumba Nahor dalam Sipituama', 'tarombo', 'Situmorang Lumba Nahor disebut sebagai unsur kedua dalam daftar tujuh Sipituama pada pendahuluan skripsi Universitas Lampung.', 'toba', 'Situmorang', 'https://digilib.unila.ac.id/28963/3/SKRIPSI%20TANPA%20BAB%20PEMBAHASAN.pdf', 'Pendahuluan, catatan kaki 10', 'tuturan wawancara dalam skripsi', 'situmorang-sipituama', NULL),
 ('sipituama-suhut-nihuta', 'Situmorang Suhut Nihuta dalam Sipituama', 'tarombo', 'Situmorang Suhut Nihuta disebut sebagai unsur ketiga dalam daftar tujuh Sipituama pada pendahuluan skripsi Universitas Lampung.', 'toba', 'Situmorang', 'https://digilib.unila.ac.id/28963/3/SKRIPSI%20TANPA%20BAB%20PEMBAHASAN.pdf', 'Pendahuluan, catatan kaki 10', 'tuturan wawancara dalam skripsi', 'situmorang-sipituama', NULL),
 ('sipituama-siringo', 'Siringo-ringo dalam Sipituama', 'tarombo', 'Siringo-ringo disebut sebagai unsur keempat dalam daftar tujuh Sipituama pada pendahuluan skripsi Universitas Lampung.', 'toba', 'Situmorang', 'https://digilib.unila.ac.id/28963/3/SKRIPSI%20TANPA%20BAB%20PEMBAHASAN.pdf', 'Pendahuluan, catatan kaki 10', 'tuturan wawancara dalam skripsi', 'situmorang-sipituama', NULL),
 ('sipituama-sitohang-uruk', 'Sitohang Uruk dalam Sipituama', 'tarombo', 'Sitohang Uruk disebut sebagai unsur kelima dalam daftar tujuh Sipituama pada pendahuluan skripsi Universitas Lampung.', 'toba', 'Situmorang', 'https://digilib.unila.ac.id/28963/3/SKRIPSI%20TANPA%20BAB%20PEMBAHASAN.pdf', 'Pendahuluan, catatan kaki 10', 'tuturan wawancara dalam skripsi', 'situmorang-sipituama', NULL),
 ('sipituama-sitohang-tonga', 'Sitohang Tonga-tonga dalam Sipituama', 'tarombo', 'Sitohang Tonga-tonga disebut sebagai unsur keenam dalam daftar tujuh Sipituama pada pendahuluan skripsi Universitas Lampung.', 'toba', 'Situmorang', 'https://digilib.unila.ac.id/28963/3/SKRIPSI%20TANPA%20BAB%20PEMBAHASAN.pdf', 'Pendahuluan, catatan kaki 10', 'tuturan wawancara dalam skripsi', 'situmorang-sipituama', NULL),
 ('sipituama-sitohang-toruan', 'Sitohang Toruan dalam Sipituama', 'tarombo', 'Sitohang Toruan disebut sebagai unsur ketujuh dalam daftar tujuh Sipituama pada pendahuluan skripsi Universitas Lampung.', 'toba', 'Situmorang', 'https://digilib.unila.ac.id/28963/3/SKRIPSI%20TANPA%20BAB%20PEMBAHASAN.pdf', 'Pendahuluan, catatan kaki 10', 'tuturan wawancara dalam skripsi', 'situmorang-sipituama', NULL),
 ('dalihan-three', 'Tiga unsur Dalihan Na Tolu', 'dalihan_na_tolu', 'Dalam uraian tentang adat Batak Toba, Dalihan Na Tolu menggambarkan tiga unsur hubungan kekerabatan: hula-hula (pihak pemberi perempuan), dongan sabutuha atau dongan tubu (kerabat semarga), dan boru (pihak penerima perempuan). Posisi tersebut bergantung pada hubungan antarkeluarga, bukan label tetap seseorang.', 'toba', NULL, 'https://download.garuda.kemdikbud.go.id/article.php?article=3409495&title=Mencari+Makna+Dalam+Acara+Mangupa-upa+Di+Kalangan+Keluarga+Etnik+Toba&val=29915', 'Uraian Dalihan Na Tolu', 'uraian artikel akademik', NULL, NULL),
 ('dalihan-hula', 'Hula-hula', 'partuturan', 'Dalam kerangka Dalihan Na Tolu Batak Toba, hula-hula adalah pihak kerabat pemberi perempuan dalam hubungan perkawinan.', 'toba', NULL, 'https://download.garuda.kemdikbud.go.id/article.php?article=3409495&title=Mencari+Makna+Dalam+Acara+Mangupa-upa+Di+Kalangan+Keluarga+Etnik+Toba&val=29915', 'Uraian Dalihan Na Tolu', 'uraian artikel akademik', NULL, NULL),
 ('dalihan-dongan', 'Dongan sabutuha atau dongan tubu', 'partuturan', 'Dalam kerangka Dalihan Na Tolu Batak Toba, dongan sabutuha atau dongan tubu menunjuk kerabat semarga dalam garis ayah.', 'toba', NULL, 'https://download.garuda.kemdikbud.go.id/article.php?article=3409495&title=Mencari+Makna+Dalam+Acara+Mangupa-upa+Di+Kalangan+Keluarga+Etnik+Toba&val=29915', 'Uraian Dalihan Na Tolu', 'uraian artikel akademik', NULL, NULL),
 ('dalihan-boru', 'Boru', 'partuturan', 'Dalam kerangka Dalihan Na Tolu Batak Toba, boru adalah pihak kerabat penerima perempuan dalam hubungan perkawinan.', 'toba', NULL, 'https://download.garuda.kemdikbud.go.id/article.php?article=3409495&title=Mencari+Makna+Dalam+Acara+Mangupa-upa+Di+Kalangan+Keluarga+Etnik+Toba&val=29915', 'Uraian Dalihan Na Tolu', 'uraian artikel akademik', NULL, NULL),
 ('ulos-role', 'Ulos dalam hubungan adat', 'custom', 'Ulos Batak Toba dapat dipakai sebagai pemberian simbolik dalam hubungan adat. Sebuah kajian tentang partonun menguraikan pemberian ulos dari pihak hula-hula kepada boru sebagai ungkapan berkat dan perlindungan.', 'toba', NULL, 'https://download.garuda.kemdikbud.go.id/article.php?article=602972&title=Revitalisasi+Profesi+Partonun+Melalui+Interaksi+Langsung+dengan+Pembeli+Kain+Ulos+di+Pematang+Siantar+Studi+Etnoarkeologi+Pendekatan+Simbiosis&val=10223', 'Bahasan fungsi ulos', 'uraian artikel akademik', NULL, NULL)
)
INSERT INTO public.kb_entries (entry_key, title, topic, content, ethnic_group_id, subject_clan_id, source_id, source_locator, provenance_note, version_label, variant_group_key, notes)
SELECT seed.entry_key, seed.title, seed.topic, seed.content, g.id, c.id, s.id, seed.locator,
  CASE WHEN seed.source_url IS NULL THEN NULL ELSE 'Ringkasan terikat pada sumber yang ditautkan; isi bukan klaim genealogis universal.' END,
  seed.version_label, seed.variant_group_key, seed.notes
FROM seed
LEFT JOIN public.ethnic_groups g ON g.code = CASE WHEN seed.group_code IS NULL THEN NULL ELSE 'batak_' || seed.group_code END
LEFT JOIN public.clans c ON c.ethnic_group_id = g.id AND pg_catalog.lower(c.name) = pg_catalog.lower(seed.clan_name)
LEFT JOIN LATERAL (SELECT id FROM public.clan_sources WHERE source_url = seed.source_url ORDER BY created_at LIMIT 1) s ON true
ON CONFLICT (entry_key) WHERE entry_key IS NOT NULL DO NOTHING;

NOTIFY pgrst, 'reload schema';
