-- Broad, additive coverage. A catalog profile is deliberately not a claim of ancestry.
-- Specific lineage and suak accounts below are separate, attributed entries.

INSERT INTO public.clan_sources (title, publisher, source_type, source_url, description)
SELECT v.title, v.publisher, v.source_type, v.url, v.description
FROM (VALUES
  ('Adat dan Budaya Karo', 'Pemerintah Kabupaten Karo', 'website', 'https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read', 'Merga Silima, Rakut Sitelu, dan Tutur Siwaluh.'),
  ('Partuha Maujana Simalungun: Lembaga Adat Penjaga Identitas Etnik Simalungun', 'Jurnal UISU', 'academic', 'https://jurnal.uisu.ac.id/index.php/mkd/article/download/4887/4821', 'Empat marga pokok Simalungun atau Sisadapur.'),
  ('Jejak Keindiaan dalam Kebudayaan Pakpak', 'Balai Arkeologi Medan', 'academic', 'https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf', 'Lima suak Pakpak dan contoh marga menurut wilayah.'),
  ('Budaya Mandailing', 'Kementerian Pendidikan dan Kebudayaan', 'book', 'https://repositori.kemendikdasmen.go.id/24151/1/Budaya%20Mandailing.pdf', 'Tarombo Mandailing, kahanggi, serta tuturan Nasution dan Lubis.'),
  ('Peranan Dalihan Na Tolu dalam Proses Interaksi', 'UIN Sunan Kalijaga', 'academic', 'https://digilib.uin-suka.ac.id/id/eprint/14393/1/BAB%20I%2C%20V%2C%20DAFTAR%20PUSTAKA.pdf', 'Konteks marga besar Angkola dan Mandailing serta Dalihan Na Tolu.'),
  ('Mengenal Tarombo, Silsilah Keluarga dan Nama Marga di Suku Batak', 'detikSumut', 'website', 'https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak', 'Satu versi tuturan tujuh putra Si Raja Lontung.')
) AS v(title, publisher, source_type, url, description)
WHERE NOT EXISTS (SELECT 1 FROM public.clan_sources s WHERE s.source_url = v.url);

-- Every active catalog row receives one puak-specific discussion entry, including
-- names that occur in more than one puak. Existing KB entries are untouched.
INSERT INTO public.kb_entries
  (entry_key, title, topic, content, ethnic_group_id, subject_clan_id,
   source_id, provenance_note, version_label, notes)
SELECT 'catalog-clan:' || c.id::text,
  'Marga ' || c.name || ' dalam ' || g.name,
  'marga',
  CASE g.code
    WHEN 'batak_toba' THEN
      c.name || ' tercatat sebagai marga Batak Toba dalam katalog Martarombo. Untuk membahas tarombo keluarga ' || c.name || ', titik awal yang berguna ialah nama ompu yang diingat, huta asal, dan urutan generasi yang diceritakan keluarga. Nama marga saja tidak menetapkan cabang atau leluhur seseorang.'
    WHEN 'batak_karo' THEN
      c.name || ' tercatat dalam katalog merga Batak Karo. Saat menelusuri keluarga ' || c.name || ', bedakan merga atau beru dari garis bere-bere dan sebutkan kampung asal; kedudukan adat dalam Rakut Sitelu bergantung pada hubungan keluarga yang sedang dibicarakan, bukan semata nama merga.'
    WHEN 'batak_simalungun' THEN
      c.name || ' tercatat dalam katalog marga Batak Simalungun. Pembahasan asal keluarga ' || c.name || ' sebaiknya menyebut cabang, kampung, dan tuturan keluarga; daftar empat marga pokok Sisadapur tidak dengan sendirinya membuktikan garis keturunan setiap nama dalam katalog.'
    WHEN 'batak_pakpak' THEN
      c.name || ' tercatat dalam katalog marga Batak Pakpak. Untuk menelusuri riwayat keluarga ' || c.name || ', suak, kampung asal, dan cerita hak ulayat dapat menjadi petunjuk pembicaraan. Kesamaan suak atau ejaan nama belum cukup untuk menyimpulkan satu garis keturunan.'
    WHEN 'batak_angkola' THEN
      c.name || ' tercatat sebagai marga Batak Angkola. Saat membahas tarombo keluarga ' || c.name || ', sebutkan huta asal dan generasi yang diingat; dalam adat Dalihan Na Tolu, kedudukan mora, kahanggi, dan anak boru mengikuti hubungan antarkeluarga yang konkret.'
    WHEN 'batak_mandailing' THEN
      c.name || ' tercatat sebagai marga Batak Mandailing. Penelusuran tarombo keluarga ' || c.name || ' dapat dimulai dari huta asal, nama leluhur yang dituturkan, dan cabang keluarga. Hubungan mora, kahanggi, dan anak boru perlu dilihat dari ikatan keluarga yang sebenarnya.'
  END || CASE WHEN EXISTS (
    SELECT 1 FROM public.clans other
    WHERE other.is_active AND other.id <> c.id
      AND pg_catalog.lower(other.name) = pg_catalog.lower(c.name)
      AND other.ethnic_group_id <> c.ethnic_group_id
  ) THEN ' Nama ini juga tercatat pada puak lain; kedua catatan tidak boleh otomatis disatukan menjadi satu silsilah.' ELSE '' END,
  g.id, c.id,
  (SELECT s.id FROM public.clan_sources s WHERE s.source_url = 'https://www.tanobatak.com/marga' ORDER BY s.created_at LIMIT 1),
  'Keanggotaan marga berasal dari katalog aktif. Petunjuk penelusuran bukan klaim garis keturunan.',
  'profil katalog dan panduan diskusi',
  'Jika keluarga memiliki versi tarombo, tambahkan sebagai entri tersendiri dengan label tuturan dan sumbernya.'
FROM public.clans c JOIN public.ethnic_groups g ON g.id = c.ethnic_group_id
WHERE c.is_active AND g.is_active
  AND g.code IN ('batak_toba','batak_karo','batak_simalungun','batak_pakpak','batak_angkola','batak_mandailing')
ON CONFLICT (entry_key) WHERE entry_key IS NOT NULL DO NOTHING;

-- Shared cultural knowledge belongs to its puak, rather than being copied as
-- a fictitious personal genealogy into hundreds of clan profiles.
WITH seed(entry_key, group_code, title, topic, content, source_url, version_label) AS (VALUES
  ('expanded-karo-merga-silima','batak_karo','Merga Silima Karo','kinship','Dalam adat Karo dikenal lima induk merga: Karo-Karo, Ginting, Tarigan, Sembiring, dan Perangin-angin. Banyak nama submerga dipakai dalam kehidupan sehari-hari; nama submerga perlu dibaca bersama merga dan tuturan keluarga yang memakainya.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian adat Karo'),
  ('expanded-karo-rakut-sitelu','batak_karo','Rakut Sitelu','partuturan','Rakut Sitelu menyusun hubungan adat Karo melalui kalimbubu, senina atau sembuyak, dan anak beru. Peran itu ditentukan oleh hubungan keluarga pada acara dan perkawinan tertentu; dua orang tidak dapat diberi tutur hanya dari kemiripan nama marganya.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian adat Karo'),
  ('expanded-karo-berebere','batak_karo','Merga, beru, dan bere-bere dalam tutur Karo','partuturan','Dalam penyebutan keluarga Karo, merga ayah dan beru ibu memberi informasi berbeda. Bere-bere menunjuk garis dari ibu; pertanyaan tentang bere-bere dapat membantu mengenali hubungan keluarga tanpa menganggap setiap pemilik merga sama memiliki tarombo yang identik.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian adat Karo'),
  ('expanded-simalungun-sisadapur','batak_simalungun','Sisadapur dalam adat Simalungun','kinship','Sinaga, Saragih, Damanik, dan Purba sering disebut empat marga pokok Simalungun atau Sisadapur. Penyebutan empat nama ini tidak berarti semua nama cabang dalam katalog dapat dipasangkan ke salah satunya tanpa tuturan yang jelas.','https://jurnal.uisu.ac.id/index.php/mkd/article/download/4887/4821','uraian Sisadapur'),
  ('expanded-pakpak-five-suak','batak_pakpak','Lima suak Pakpak','origin','Dalam pembahasan Pakpak dikenal pembagian wilayah suak: Simsim, Keppas, Pegagan, Kelasen, dan Boang. Suak membantu membicarakan asal wilayah, tetapi tidak otomatis menyatakan dua marga dalam satu suak mempunyai satu leluhur.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','uraian lima suak'),
  ('expanded-pakpak-simsim','batak_pakpak','Marga yang disebut dalam Suak Simsim','kinship','Sebuah uraian tentang Pakpak menyebut Berutu, Sinamo, Padang, Solin, Banurea, Boang Manalu, Cibro, dan beberapa nama lain sebagai contoh marga dalam Suak Simsim. Ini pengelompokan wilayah dan komunitas, bukan bagan keturunan antarmarga.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh dalam uraian Pakpak'),
  ('expanded-pakpak-pegagan','batak_pakpak','Marga yang disebut dalam Suak Pegagan','kinship','Dalam uraian tentang wilayah Pakpak, Lingga, Matanari, dan Manik disebut antara contoh marga yang dijumpai dalam pembahasan Suak Pegagan. Cabang keluarga dan kampung tetap perlu diperiksa untuk penelusuran tarombo yang lebih rinci.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh dalam uraian Pakpak'),
  ('expanded-mandailing-tarombo','batak_mandailing','Tarombo dalam keluarga Mandailing','tarombo','Dalam tradisi Mandailing, tarombo keluarga mengikuti garis ayah dan dapat mencatat nama dari leluhur yang dituturkan sampai generasi berikutnya. Buku budaya Mandailing memberi contoh Nasution dengan Sibaroar atau Sutan Djaru dan Lubis dengan Namora Pande Bosi; contoh tersebut tidak boleh dipindahkan begitu saja ke marga Mandailing lain.','https://repositori.kemendikdasmen.go.id/24151/1/Budaya%20Mandailing.pdf','uraian budaya Mandailing'),
  ('expanded-mandailing-kahanggi','batak_mandailing','Kahanggi dalam partuturan Mandailing','partuturan','Kahanggi adalah sebutan untuk kerabat semarga dalam pembahasan adat Mandailing. Kedudukan mora dan anak boru timbul dari hubungan perkawinan antarkeluarga; tutur yang tepat tetap bergantung pada hubungan konkret, bukan hanya daftar nama marga.','https://repositori.kemendikdasmen.go.id/24151/1/Budaya%20Mandailing.pdf','uraian budaya Mandailing'),
  ('expanded-angkola-context','batak_angkola','Marga dan Dalihan Na Tolu Angkola','partuturan','Dalam pembahasan adat Angkola, hubungan mora, kahanggi, dan anak boru menjadi kerangka untuk menanyakan posisi keluarga. Harahap dan Siregar disebut di antara marga besar Angkola dalam sebuah uraian; hal itu bukan pernyataan bahwa semua pemilik dua marga tersebut satu garis keturunan.','https://digilib.uin-suka.ac.id/id/eprint/14393/1/BAB%20I%2C%20V%2C%20DAFTAR%20PUSTAKA.pdf','uraian Angkola'),
  ('expanded-toba-lontung','batak_toba','Tuturan tujuh putra Si Raja Lontung','tarombo','Satu versi tarombo Toba menyebut Tuan Situmorang, Sinaga, Pandiangan, Nainggolan, Simatupang, Aritonang, dan Siregar sebagai tujuh putra Si Raja Lontung. Urutan dan rincian cabang dapat berbeda dalam tuturan keluarga lain.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','satu versi tuturan Lontung')
)
INSERT INTO public.kb_entries
  (entry_key, title, topic, content, ethnic_group_id, source_id, source_locator, provenance_note, version_label)
SELECT seed.entry_key, seed.title, seed.topic, seed.content, g.id, s.id,
  'Uraian tentang ' || seed.title,
  'Ringkasan satu sumber atau kerangka adat; bukan pengesahan silsilah semua keluarga.',
  seed.version_label
FROM seed JOIN public.ethnic_groups g ON g.code = seed.group_code
LEFT JOIN LATERAL (SELECT id FROM public.clan_sources WHERE source_url = seed.source_url ORDER BY created_at LIMIT 1) s ON true
ON CONFLICT (entry_key) WHERE entry_key IS NOT NULL DO NOTHING;

-- Individual accounts are attached only where a source names that marga.
WITH seed(entry_key, group_code, clan_name, title, topic, content, source_url, version_label, variant_group_key) AS (VALUES
  ('expanded-lontung-sinaga','batak_toba','Sinaga','Sinaga dalam tuturan Lontung','ancestry','Dalam satu tuturan Si Raja Lontung, Sinaga disebut sebagai salah satu dari tujuh putranya. Rincian keluarga Sinaga tertentu tetap perlu ditelusuri dari cabang dan huta masing-masing.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut',NULL),
  ('expanded-lontung-pandiangan','batak_toba','Pandiangan','Pandiangan Toba dalam tuturan Lontung','ancestry','Dalam satu tuturan Toba, Pandiangan disebut di antara tujuh putra Si Raja Lontung. Pandiangan yang juga tercatat pada katalog Karo tidak otomatis memiliki garis yang sama dengan tuturan Toba ini.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut',NULL),
  ('expanded-lontung-nainggolan','batak_toba','Nainggolan','Nainggolan dalam tuturan Lontung','ancestry','Satu versi tarombo menempatkan Nainggolan di antara tujuh putra Si Raja Lontung. Cerita tentang cabang dan urutan generasi Nainggolan perlu dibedakan dari daftar tujuh nama pokok tersebut.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut',NULL),
  ('expanded-lontung-simatupang','batak_toba','Simatupang','Simatupang dalam tuturan Lontung','ancestry','Dalam tuturan tujuh putra Si Raja Lontung, Simatupang termasuk nama yang disebut. Tuturan ini memberi konteks rumpun, tetapi belum menentukan garis keluarga Simatupang tertentu.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut',NULL),
  ('expanded-lontung-aritonang','batak_toba','Aritonang','Aritonang dalam tuturan Lontung','ancestry','Aritonang disebut sebagai salah satu dari tujuh putra Si Raja Lontung dalam satu versi tarombo. Versi ini dapat didiskusikan bersama cerita ompu dan huta keluarga Aritonang.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut',NULL),
  ('expanded-lontung-siregar','batak_toba','Siregar','Siregar dalam tuturan Lontung','ancestry','Siregar tercantum di antara tujuh putra Si Raja Lontung dalam satu tuturan Toba. Rincian cabang Siregar tidak dapat disimpulkan hanya dari daftar tujuh nama itu.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut',NULL),
  ('expanded-karo-ginting','batak_karo','Ginting','Ginting dalam Merga Silima','kinship','Ginting adalah salah satu dari lima induk merga yang disebut dalam adat Karo. Untuk menanyakan cabang Ginting tertentu, nama submerga dan kampung keluarga perlu disebutkan.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian Merga Silima',NULL),
  ('expanded-karo-karokaro','batak_karo','Karokaro','Karokaro dalam Merga Silima','kinship','Karo-Karo disebut sebagai salah satu dari lima induk merga Karo. Katalog Martarombo menulis nama Karokaro; penyebutan ini tidak menyimpulkan rincian hubungan semua submerga Karo-Karo.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian Merga Silima',NULL),
  ('expanded-karo-tarigan','batak_karo','Tarigan','Tarigan dalam Merga Silima','kinship','Tarigan termasuk lima induk merga Karo. Perbincangan tentang Tarigan dapat dilanjutkan dengan menanyakan submerga dan asal kampung agar tutur keluarga lebih tepat.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian Merga Silima',NULL),
  ('expanded-karo-sembiring','batak_karo','Sembiring','Sembiring dalam Merga Silima','kinship','Sembiring adalah salah satu dari lima induk merga Karo. Penyebutan Sembiring saja belum menentukan cabang keluarga maupun bere-bere seseorang.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian Merga Silima',NULL),
  ('expanded-karo-peranginangin','batak_karo','Peranginangin','Peranginangin dalam Merga Silima','kinship','Perangin-angin disebut di antara lima induk merga Karo; katalog memuat ejaan Peranginangin. Perbedaan ejaan dan nama submerga perlu dijelaskan saat membandingkan cerita keluarga.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian Merga Silima',NULL),
  ('expanded-simalungun-damanik','batak_simalungun','Damanik','Damanik dalam Sisadapur','kinship','Damanik disebut sebagai satu dari empat marga pokok Simalungun dalam uraian Sisadapur. Cabang dan cerita asal keluarga Damanik dapat mempunyai rincian yang tidak dijelaskan oleh daftar empat marga pokok.','https://jurnal.uisu.ac.id/index.php/mkd/article/download/4887/4821','uraian Sisadapur',NULL),
  ('expanded-simalungun-saragih','batak_simalungun','Saragih','Saragih dalam Sisadapur','kinship','Saragih disebut bersama Sinaga, Damanik, dan Purba sebagai empat marga pokok Simalungun. Nama cabang yang dipakai keluarga Saragih perlu dicatat tersendiri ketika membahas silsilahnya.','https://jurnal.uisu.ac.id/index.php/mkd/article/download/4887/4821','uraian Sisadapur',NULL),
  ('expanded-mandailing-nasution','batak_mandailing','Nasution','Sibaroar dalam tuturan Nasution Mandailing','ancestor','Buku Budaya Mandailing menuturkan Sibaroar, juga disebut Sutan Djaru, sebagai tokoh pangkal dalam tarombo Nasution. Ini adalah tuturan yang dicatat buku tersebut; rincian setiap keluarga Nasution tetap perlu mengikuti tarombo keluarganya.','https://repositori.kemendikdasmen.go.id/24151/1/Budaya%20Mandailing.pdf','tuturan dalam Budaya Mandailing','nasution-origin'),
  ('expanded-mandailing-lubis','batak_mandailing','Lubis','Namora Pande Bosi dalam tuturan Lubis','ancestor','Dalam buku Budaya Mandailing, Namora Pande Bosi disebut sebagai leluhur pangkal dalam tarombo Lubis. Cerita keluarga Lubis dapat menuturkan rincian cabang dan generasi yang berbeda.','https://repositori.kemendikdasmen.go.id/24151/1/Budaya%20Mandailing.pdf','tuturan dalam Budaya Mandailing','lubis-origin'),
  ('expanded-angkola-harahap','batak_angkola','Harahap','Harahap dalam pembahasan Angkola','historical_note','Harahap disebut sebagai salah satu marga besar dalam uraian masyarakat Angkola. Sebutan marga besar menjelaskan kehadiran sosial, bukan urutan leluhur atau bukti hubungan genealogis dengan marga lain.','https://digilib.uin-suka.ac.id/id/eprint/14393/1/BAB%20I%2C%20V%2C%20DAFTAR%20PUSTAKA.pdf','uraian Angkola',NULL),
  ('expanded-pakpak-berutu','batak_pakpak','Berutu','Berutu dalam Suak Simsim','origin','Berutu disebut dalam sebuah uraian sebagai salah satu marga pada wilayah Suak Simsim Pakpak. Cerita asal keluarga Berutu yang lebih khusus perlu dibedakan dari pengelompokan wilayah suak ini.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Simsim',NULL),
  ('expanded-pakpak-sinamo','batak_pakpak','Sinamo','Sinamo dalam Suak Simsim','origin','Sinamo termasuk contoh marga yang disebut dalam pembahasan Suak Simsim Pakpak. Suak menunjukkan konteks wilayah, bukan bagan leluhur Sinamo yang lengkap.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Simsim',NULL),
  ('expanded-pakpak-padang','batak_pakpak','Padang','Padang dalam Suak Simsim','origin','Sebuah uraian Pakpak memasukkan Padang dalam contoh marga Suak Simsim. Kisah cabang marga Padang sebaiknya dibahas bersama kampung dan tuturan keluarga tertentu.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Simsim',NULL),
  ('expanded-pakpak-solin','batak_pakpak','Solin','Solin dalam Suak Simsim','origin','Solin tercantum di antara contoh marga Suak Simsim Pakpak dalam sebuah uraian wilayah. Dari kesamaan suak saja tidak dapat disimpulkan hubungan generasi Solin dengan marga lain.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Simsim',NULL),
  ('expanded-pakpak-banurea','batak_pakpak','Banurea','Banurea dalam Suak Simsim','origin','Banurea disebut sebagai contoh marga di Suak Simsim dalam pembahasan masyarakat Pakpak. Cerita leluhur Banurea tertentu perlu ditelusuri melalui tuturan keluarganya.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Simsim',NULL),
  ('expanded-pakpak-boangmanalu','batak_pakpak','Boangmanalu','Boangmanalu dalam Suak Simsim','origin','Boang Manalu tercantum dalam contoh marga Suak Simsim Pakpak; katalog menuliskannya Boangmanalu. Kedua bentuk tulisan perlu dibaca dalam konteks nama keluarga yang sama pada uraian itu, tanpa mengira semua cabangnya sudah terpetakan.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Simsim',NULL),
  ('expanded-pakpak-cibro','batak_pakpak','Cibro','Cibro dalam Suak Simsim','origin','Cibro termasuk contoh marga yang ditempatkan pada pembahasan Suak Simsim Pakpak. Untuk tarombo Cibro yang rinci, kampung dan generasi keluarga tetap penting.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Simsim',NULL),
  ('expanded-pakpak-lingga','batak_pakpak','Lingga','Lingga dalam Suak Pegagan','origin','Lingga disebut di antara contoh marga dalam pembahasan Suak Pegagan Pakpak. Kesamaan wilayah dengan marga lain tidak otomatis menyatakan satu leluhur.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Pegagan',NULL),
  ('expanded-pakpak-matanari','batak_pakpak','Matanari','Matanari dalam Suak Pegagan','origin','Matanari ditempatkan di antara contoh marga Suak Pegagan dalam sebuah uraian tentang Pakpak. Rincian asal keluarga Matanari dapat dibahas dari kampung asal dan cerita yang diwariskan.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Pegagan',NULL),
  ('expanded-pakpak-manik','batak_pakpak','Manik','Manik dalam Suak Pegagan','origin','Manik disebut di antara contoh marga dalam pembahasan Suak Pegagan Pakpak. Karena katalog juga memuat nama Manik dengan penanda cabang, hubungan antarnama itu perlu dikaji dari tuturan keluarga, bukan dari ejaan saja.','https://repositori.kemendikdasmen.go.id/7233/1/SANGKAKALA%2021-2008.pdf','contoh Suak Pegagan',NULL)
)
INSERT INTO public.kb_entries
  (entry_key, title, topic, content, ethnic_group_id, subject_clan_id,
   source_id, source_locator, provenance_note, version_label, variant_group_key)
SELECT seed.entry_key, seed.title, seed.topic, seed.content, g.id, c.id,
  s.id, seed.title, 'Tuturan atau pengelompokan sesuai sumber; bukan kepastian bagi setiap keluarga.',
  seed.version_label, seed.variant_group_key
FROM seed JOIN public.ethnic_groups g ON g.code = seed.group_code
JOIN public.clans c ON c.ethnic_group_id = g.id AND pg_catalog.lower(c.name) = pg_catalog.lower(seed.clan_name) AND c.is_active
LEFT JOIN LATERAL (SELECT id FROM public.clan_sources WHERE source_url = seed.source_url ORDER BY created_at LIMIT 1) s ON true
ON CONFLICT (entry_key) WHERE entry_key IS NOT NULL DO NOTHING;

-- Explicitly scoped cross-marga relationships. These are accounts of a shared
-- tuturan or parallel adat position, never a claim about two living people.
WITH pairs(entry_key, group_code, left_name, right_name, content, source_url, version_label) AS (VALUES
  ('expanded-relation-lontung-sinaga','batak_toba','Situmorang','Sinaga','Dalam satu versi tarombo, Situmorang dan Sinaga sama-sama disebut di antara tujuh putra Si Raja Lontung. Rincian cabang kedua keluarga tetap perlu diperiksa terpisah.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut'),
  ('expanded-relation-lontung-pandiangan','batak_toba','Situmorang','Pandiangan','Situmorang dan Pandiangan Toba sama-sama disebut dalam tuturan tujuh putra Si Raja Lontung. Nama Pandiangan pada puak lain tidak termasuk dalam klaim ini.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut'),
  ('expanded-relation-lontung-nainggolan','batak_toba','Situmorang','Nainggolan','Satu tuturan menempatkan Situmorang dan Nainggolan di antara putra Si Raja Lontung; tuturan ini tidak merinci hubungan dua keluarga masa kini.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut'),
  ('expanded-relation-lontung-simatupang','batak_toba','Situmorang','Simatupang','Dalam satu daftar tujuh putra Si Raja Lontung, Situmorang dan Simatupang sama-sama disebut. Cerita masing-masing cabang dapat berkembang berbeda.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut'),
  ('expanded-relation-lontung-aritonang','batak_toba','Situmorang','Aritonang','Situmorang dan Aritonang muncul bersama dalam satu versi tuturan keturunan Si Raja Lontung; hubungan generasi keluarga tertentu tidak dapat dibaca dari daftar ini saja.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut'),
  ('expanded-relation-lontung-siregar','batak_toba','Situmorang','Siregar','Situmorang dan Siregar disebut bersama dalam satu versi tujuh putra Si Raja Lontung. Itu konteks satu tuturan Toba, bukan penetapan hubungan dua pengunjung.','https://www.detik.com/sumut/budaya/d-7414537/mengenal-tarombo-silsilah-keluarga-dan-nama-marga-di-suku-batak','versi detikSumut'),
  ('expanded-relation-karo-ginting-tarigan','batak_karo','Ginting','Tarigan','Ginting dan Tarigan adalah dua induk merga dalam Merga Silima Karo. Mereka disebut berdampingan sebagai kelompok adat, bukan sebagai dua cabang satu leluhur.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian Merga Silima'),
  ('expanded-relation-karo-ginting-sembiring','batak_karo','Ginting','Sembiring','Ginting dan Sembiring termasuk dua nama induk dalam Merga Silima Karo. Tutur antaranggota mereka bergantung pada hubungan keluarga dan perkawinan.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian Merga Silima'),
  ('expanded-relation-karo-ginting-karokaro','batak_karo','Ginting','Karokaro','Ginting dan Karo-Karo termasuk induk Merga Silima Karo. Daftar adat ini tidak menyamakan asal garis keturunan kedua merga.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian Merga Silima'),
  ('expanded-relation-karo-ginting-peranginangin','batak_karo','Ginting','Peranginangin','Ginting dan Perangin-angin disebut sebagai dua induk Merga Silima Karo. Nama-nama ini dipakai untuk menata hubungan adat, bukan sebagai bukti hubungan genealogis tunggal.','https://erlajar.karokab.go.id/blog/adat-dan-budaya-karo/read','uraian Merga Silima'),
  ('expanded-relation-simalungun-damanik-saragih','batak_simalungun','Damanik','Saragih','Damanik dan Saragih sama-sama termasuk empat marga pokok yang disebut Sisadapur di Simalungun. Penyebutan bersama tidak berarti keduanya satu garis ayah.','https://jurnal.uisu.ac.id/index.php/mkd/article/download/4887/4821','uraian Sisadapur')
)
INSERT INTO public.kb_entries
  (entry_key, title, topic, content, ethnic_group_id, subject_clan_id, object_clan_id,
   relationship_label, source_id, source_locator, provenance_note, version_label)
SELECT p.entry_key, 'Hubungan ' || p.left_name || ' dan ' || p.right_name || ' dalam ' || g.name,
  'clan_relationship', p.content, g.id, left_clan.id, right_clan.id,
  'berdampingan dalam satu tuturan atau kelompok adat', s.id, p.entry_key,
  'Hubungan dibatasi pada konteks sumber; bukan klaim hubungan dua individu.', p.version_label
FROM pairs p JOIN public.ethnic_groups g ON g.code = p.group_code
JOIN public.clans left_clan ON left_clan.ethnic_group_id = g.id AND pg_catalog.lower(left_clan.name) = pg_catalog.lower(p.left_name) AND left_clan.is_active
JOIN public.clans right_clan ON right_clan.ethnic_group_id = g.id AND pg_catalog.lower(right_clan.name) = pg_catalog.lower(p.right_name) AND right_clan.is_active
LEFT JOIN LATERAL (SELECT id FROM public.clan_sources WHERE source_url = p.source_url ORDER BY created_at LIMIT 1) s ON true
ON CONFLICT (entry_key) WHERE entry_key IS NOT NULL DO NOTHING;

-- Exact-clan scope prevents the 492 broad profiles from drowning out a named
-- clan query. The signature and anonymous visitor gate remain unchanged.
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
  v_named_clans uuid[];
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
  SELECT pg_catalog.array_agg(c.id) INTO v_named_clans
  FROM public.clans c JOIN public.ethnic_groups g ON g.id = c.ethnic_group_id
  WHERE c.is_active AND g.is_active AND v_terms IS NOT NULL
    AND (pg_catalog.lower(c.name) = ANY(v_terms)
      OR pg_catalog.regexp_split_to_array(pg_catalog.lower(c.name), '[[:space:]]+') <@ v_terms);
  RETURN QUERY
  SELECT e.id, e.title, e.topic, e.content, e.version_label,
    e.variant_group_key, s.title, s.source_url, e.notes,
    ((SELECT pg_catalog.count(*)::integer FROM pg_catalog.unnest(v_terms) t
      WHERE pg_catalog.strpos(pg_catalog.lower(coalesce(e.title, '')), t) > 0) * 12
      + (SELECT pg_catalog.count(*)::integer FROM pg_catalog.unnest(v_terms) t
      WHERE pg_catalog.strpos(pg_catalog.lower(e.content), t) > 0) * 3
      + CASE WHEN e.subject_clan_id = ANY(v_named_clans) THEN 100 ELSE 0 END
      + CASE WHEN e.object_clan_id = ANY(v_named_clans) THEN 45 ELSE 0 END
      + CASE WHEN v_named_clans IS NULL AND e.subject_clan_id IS NULL THEN 15 ELSE 0 END
      + CASE WHEN e.subject_clan_id = v_clan THEN 5 ELSE 0 END
      + CASE WHEN e.ethnic_group_id = v_group THEN 3 ELSE 0 END) AS score
  FROM public.kb_entries e LEFT JOIN public.clan_sources s ON s.id = e.source_id
  WHERE v_terms IS NOT NULL AND (
    (v_named_clans IS NOT NULL AND (e.subject_clan_id = ANY(v_named_clans) OR e.object_clan_id = ANY(v_named_clans)))
    OR (v_named_clans IS NULL AND EXISTS (
      SELECT 1 FROM pg_catalog.unnest(v_terms) t
      WHERE pg_catalog.strpos(pg_catalog.lower(coalesce(e.title, '')), t) > 0
        OR pg_catalog.strpos(pg_catalog.lower(e.content), t) > 0)))
  ORDER BY 10 DESC, e.created_at DESC
  LIMIT pg_catalog.least(pg_catalog.greatest(coalesce(p_limit, 12), 1), 16);
END;
$function$;
REVOKE ALL ON FUNCTION public.search_kb_for_visitor(text[], integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_kb_for_visitor(text[], integer) TO authenticated;
NOTIFY pgrst, 'reload schema';
