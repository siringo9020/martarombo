-- Additional Mandailing narratives are attributed as one thesis's account.
-- They remain separate from the existing Budaya Mandailing entries.
INSERT INTO public.clan_sources (title, author, publisher, source_type, source_url, description)
SELECT 'Perkawinan Satu Marga dalam Adat Mandailing di Desa Huta Pungkut',
  'Erliyanti Lubis', 'UIN Syarif Hidayatullah Jakarta', 'academic',
  'https://repository.uinjkt.ac.id/dspace/bitstream/123456789/28436/1/ERLIYANTI%20LUBIS-FSH.pdf',
  'Bagian asal-usul marga merangkum tuturan beberapa marga Mandailing; merupakan versi dalam satu tesis.'
WHERE NOT EXISTS (
  SELECT 1 FROM public.clan_sources
  WHERE source_url = 'https://repository.uinjkt.ac.id/dspace/bitstream/123456789/28436/1/ERLIYANTI%20LUBIS-FSH.pdf'
);

WITH seed(entry_key, clan_name, title, topic, content, variant_group_key) AS (VALUES
  ('expanded-nasution-baroar-nasakti','Nasution','Baroar Nasakti dalam versi asal Nasution','ancestor','Sebuah tesis menuturkan Baroar Nasakti sebagai pembawa marga Nasution dan mengaitkan orang tuanya dengan Batara Pinayungan serta Lidung Bulan. Tuturan ini memberi rincian asal tokoh yang tidak dijelaskan dalam semua versi tarombo Nasution.','nasution-origin'),
  ('expanded-lubis-angin-bugis','Lubis','Angin Bugis dalam versi asal Lubis','ancestry','Dalam satu versi yang dirangkum tesis, Angin Bugis atau Sutan Bugis dikisahkan datang ke Hutapanopaan dan garis keturunannya sampai pada tokoh bergelar Namora Pande Bosi III. Sebutan dan urutan generasi pada tuturan ini perlu dibaca bersama versi keluarga Lubis lain.','lubis-origin'),
  ('expanded-rangkuti-sutan-pane','Rangkuti','Mangaraja Sutan Pane dalam tuturan Rangkuti','ancestor','Tesis tersebut menuturkan Mangaraja Sutan Pane sebagai tokoh moyang dalam cerita Rangkuti dan Parinduri. Dalam kelanjutan ceritanya, Datu Janggut Marpayung Aji dikaitkan dengan nama Rangkuti. Ini satu tuturan yang perlu dibandingkan dengan cerita keluarga setempat.',NULL),
  ('expanded-parinduri-sutan-pane','Parinduri','Tuturan asal Parinduri dari garis Sutan Pane','ancestry','Dalam versi yang dirangkum tesis, sebagian keturunan Datu Janggut Marpayung Aji disebut bergerak ke Tamiang dan membawa nama Parinduri; cerita itu mengaitkan Rangkuti dan Parinduri dengan Mangaraja Sutan Pane. Hubungan setiap cabang keluarga masih perlu ditelusuri tersendiri.',NULL),
  ('expanded-daulay-melayu','Daulay','Tuturan asal Daulay dari rombongan Melayu','origin','Sebuah tesis memasukkan Daulay bersama nama lain dalam kisah rombongan Melayu dari Batubara, Asahan, yang dipimpin Parmato Sopiak dan Datu Bitcu Rayo. Uraian ini tidak menetapkan garis ayah setiap keluarga Daulay dari salah satu tokoh tersebut.',NULL)
)
INSERT INTO public.kb_entries
  (entry_key, title, topic, content, ethnic_group_id, subject_clan_id,
   source_id, source_locator, provenance_note, version_label, variant_group_key)
SELECT seed.entry_key, seed.title, seed.topic, seed.content, g.id, c.id, s.id,
  'Bagian asal-usul marga Mandailing',
  'Tuturan yang dikutip satu tesis, bukan keputusan tentang kebenaran semua garis keluarga.',
  'versi tesis Erliyanti Lubis', seed.variant_group_key
FROM seed JOIN public.ethnic_groups g ON g.code = 'batak_mandailing'
JOIN public.clans c ON c.ethnic_group_id = g.id AND pg_catalog.lower(c.name) = pg_catalog.lower(seed.clan_name) AND c.is_active
LEFT JOIN LATERAL (
  SELECT id FROM public.clan_sources
  WHERE source_url = 'https://repository.uinjkt.ac.id/dspace/bitstream/123456789/28436/1/ERLIYANTI%20LUBIS-FSH.pdf'
  ORDER BY created_at LIMIT 1
) s ON true
ON CONFLICT (entry_key) WHERE entry_key IS NOT NULL DO NOTHING;

INSERT INTO public.kb_entries
  (entry_key, title, topic, content, ethnic_group_id, subject_clan_id,
   object_clan_id, relationship_label, source_id, source_locator,
   provenance_note, version_label)
SELECT 'expanded-relation-rangkuti-parinduri',
  'Rangkuti dan Parinduri dalam satu tuturan Mandailing',
  'clan_relationship',
  'Satu tesis mengaitkan cerita Rangkuti dan Parinduri dengan Mangaraja Sutan Pane serta keturunan Datu Janggut Marpayung Aji. Ini hubungan menurut tuturan dalam tesis tersebut, bukan penetapan garis dua keluarga tertentu.',
  g.id, r.id, p.id, 'dikaitkan dalam satu versi tuturan', s.id,
  'Bagian asal-usul marga Mandailing',
  'Rujuk versi keluarga setempat bila ada perbedaan.', 'versi tesis Erliyanti Lubis'
FROM public.ethnic_groups g
JOIN public.clans r ON r.ethnic_group_id = g.id AND r.name = 'Rangkuti' AND r.is_active
JOIN public.clans p ON p.ethnic_group_id = g.id AND p.name = 'Parinduri' AND p.is_active
LEFT JOIN LATERAL (
  SELECT id FROM public.clan_sources
  WHERE source_url = 'https://repository.uinjkt.ac.id/dspace/bitstream/123456789/28436/1/ERLIYANTI%20LUBIS-FSH.pdf'
  ORDER BY created_at LIMIT 1
) s ON true
WHERE g.code = 'batak_mandailing'
ON CONFLICT (entry_key) WHERE entry_key IS NOT NULL DO NOTHING;

NOTIFY pgrst, 'reload schema';
