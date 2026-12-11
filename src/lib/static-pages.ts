export type InfoSection = { heading: string; paragraphs: string[]; bullets?: string[] };
export type InfoPage = { title: string; eyebrow: string; description: string; sections: InfoSection[] };

export const staticPages: Record<string, InfoPage> = {
  tentang: {
    title: "Tentang Martarombo", eyebrow: "KENALI MARTAROMBO",
    description: "Martarombo mempertemukan sesama orang Batak untuk saling menyapa dan bertukar cerita. Di sini ada daftar marga serta catatan budaya yang terus bertambah.",
    sections: [
      { heading: "Apa itu Martarombo?", paragraphs: ["Di Martarombo, kamu bergabung dengan nama marga dan nomor sapaan sementara. Setelah itu, lihat siapa yang sedang online dan mulailah berkenalan. Catatan marga dan budaya bisa menjadi awal obrolan."] },
      { heading: "Tujuan dan arah", paragraphs: ["Kami ingin orang Batak punya ruang untuk saling mengenal, dari mana pun asalnya. Daftar Martarombo mencakup enam puak dan bisa berkembang seiring makin banyak cerita dibagikan."] },
      { heading: "Cara kami memandang tarombo", paragraphs: ["Tentang tarombo, satu keluarga bisa menyimpan tuturan yang berbeda dari keluarga lain. Kami menampilkan cerita yang tersedia beserta rujukannya bila ada; daftar marga bukan bukti hubungan keluarga seseorang."] },
      { heading: "Bergabung dalam percakapan", paragraphs: ["Pilih laki-laki atau perempuan, puak, lalu marga di beranda. Sesudah itu, kamu bisa melihat siapa yang hadir dan menyapa mereka."] },
    ],
  },
  bantuan: {
    title: "Bantuan", eyebrow: "PANDUAN PENGGUNA",
    description: "Baru pertama kali di sini? Simak cara memilih marga, menyapa anggota, dan memakai panggilan suara atau video.",
    sections: [
      { heading: "Bagaimana cara memulai?", paragraphs: ["Di beranda, pilih laki-laki atau perempuan, puak, lalu margamu. Tekan “Mari Bergabung”. Nama sapaan berupa marga dan tiga angka akan disiapkan untukmu."] },
      { heading: "Berapa lama identitas berlaku?", paragraphs: ["Nama sapaanmu berlaku selama 24 jam dan diperbarui saat kamu masih aktif. Kalau sudah kedaluwarsa, pilih kembali puak, marga, dan jenis kelamin."] },
      { heading: "Bagaimana menemukan teman bicara?", paragraphs: ["Lihat daftar anggota yang sedang hadir, saring menurut puak, atau cari nama marga. Tekan ikon obrolan untuk menyapa. Dua kawan semarga juga selalu tersedia untuk obrolan teks; mereka tidak bisa menerima panggilan."] },
      { heading: "Chat dan panggilan", paragraphs: ["Obrolan teks berlangsung langsung antara kamu dan anggota yang disapa. Untuk menelepon, pilih ikon suara atau video pada anggota yang hadir. Izinkan mikrofon atau kamera saat diminta; penerima bisa menerima atau menolak panggilan."] },
      { heading: "Jika koneksi terputus", paragraphs: ["Kalau daftar atau obrolan terhenti, periksa internet lalu muat ulang halaman. Untuk telepon, pastikan izin mikrofon atau kamera sudah diberikan. Sambungan di jaringan tertentu mungkin tetap gagal bila perlu jalur relay yang belum tersedia."] },
      { heading: "Apakah percakapan disimpan?", paragraphs: ["Pesan tidak disimpan sebagai riwayat di database Martarombo. Selama kamu mengobrol, pesan berada sementara di memori browser. Saat sesi atau halaman ditutup, salinan obrolan itu hilang dari sesi tersebut."] },
    ],
  },
  privasi: {
    title: "Kebijakan Privasi", eyebrow: "INFORMASI DATA",
    description: "Di halaman ini kami jelaskan data yang dipakai Martarombo, cara obrolan berlangsung, dan apa yang diketahui tentang penyimpanan oleh penyedia layanan.",
    sections: [
      { heading: "Pengelola dan kontak resmi", paragraphs: ["Identitas badan usaha, alamat, dan kontak privasi belum ditetapkan. Kami akan mencantumkan informasi resmi di halaman Kontak setelah tersedia."] },
      { heading: "Data yang digunakan", paragraphs: ["Saat bergabung, Supabase membuat pengenal sesi tanpa nama akun atau kata sandi. Identitas sementara mencatat puak, marga, jenis kelamin, nomor sapaan, waktu aktivitas, dan masa berlaku. Browser serta penyedia layanan dapat memproses data teknis—misalnya alamat IP, waktu akses, dan catatan koneksi—sesuai pengaturan mereka."] },
      { heading: "Saat kamu hadir dan berbincang", paragraphs: ["Ketika kamu bergabung, nama marga, nomor sapaan, puak, dan status online dibagikan lewat Supabase Realtime. Pesan tidak disimpan sebagai riwayat permanen di basis data Martarombo. Panggilan suara dan video menghubungkan browser secara langsung; Martarombo tidak menyediakan fitur perekaman. Data sambungan tetap dapat diproses sementara oleh browser dan layanan jaringan yang dipakai."] },
      { heading: "Bacaan dan anggota virtual", paragraphs: ["Bahan bacaan diambil dari catatan pengetahuan Martarombo. Saat berbincang dengan anggota virtual, pesan dan konteks obrolan dikirim ke server untuk menyiapkan balasan. Obrolan tidak otomatis menjadi catatan umum dan tidak disimpan sebagai riwayat di basis data aplikasi."] },
      { heading: "Masa berlaku dan retensi", paragraphs: ["Identitas berlaku 24 jam dan diperbarui saat kamu aktif. Masa berlaku ini tidak berarti catatan teknis di penyedia layanan ikut terhapus saat itu juga. Lama penyimpanan log Supabase, hosting, dan jaringan mengikuti pengaturan serta kebijakan masing-masing penyedia."] },
      { heading: "Permintaan terkait data", paragraphs: ["Jika ingin bertanya tentang akses atau meminta koreksi maupun penghapusan data, hubungi pengelola melalui kontak resmi setelah tersedia. Jangan kirim informasi pribadi yang sensitif di ruang percakapan."] },
    ],
  },
  "syarat-ketentuan": {
    title: "Syarat dan Ketentuan", eyebrow: "ATURAN PENGGUNAAN",
    description: "Sebelum ikut berbincang, baca aturan sederhana agar ruang ini tetap nyaman bagi semua.",
    sections: [
      { heading: "Penerimaan dan kelayakan", paragraphs: ["Dengan menggunakan Martarombo, kamu setuju mengikuti ketentuan ini dan bertanggung jawab atas perangkat serta koneksimu. Nama marga dan nomor hanya nama sapaan sementara—bukan bukti identitas resmi ataupun hubungan keluarga."] },
      { heading: "Percakapan yang aman", paragraphs: ["Jangan melecehkan, mengancam, mendiskriminasi, menipu, mengirim spam, menyebarkan perangkat lunak berbahaya, atau membagikan data orang lain tanpa izin. Hormati perbedaan adat, puak, marga, dan cerita tarombo."] },
      { heading: "Materi budaya", paragraphs: ["Catatan budaya dan tarombo dapat memuat beberapa versi. Catatan itu bukan pengesahan silsilah pribadi; jangan menyampaikan dugaan hubungan keluarga seolah-olah sudah pasti."] },
      { heading: "Pelaporan dan penghentian", paragraphs: ["Fitur lapor dan blokir belum tersedia. Jika merasa tidak nyaman, hentikan obrolan. Kontak resmi pengelola belum tersedia, jadi laporan belum dapat dikirim lewat aplikasi. Kemampuan moderasi saat ini masih terbatas."] },
      { heading: "Ketersediaan dan perubahan", paragraphs: ["Layanan bisa berubah atau sesekali terganggu karena jaringan, perangkat, atau penyedia layanan. Jika ketentuan berubah, pembaruan akan dicantumkan di situs. Kontak pengelola akan ditambahkan setelah resmi tersedia."] },
    ],
  },
  "pedoman-komunitas": {
    title: "Pedoman Komunitas", eyebrow: "RUANG YANG SALING MENGHORMATI",
    description: "Beberapa pegangan agar kita bisa berbincang dengan nyaman dan saling menghormati.",
    sections: [
      { heading: "Saling menghormati", paragraphs: ["Mulailah dengan sapaan yang baik. Asal puak, marga, agama, gender, atau pendapat yang berbeda bukan alasan untuk merendahkan siapa pun."] },
      { heading: "Jaga batas pribadi", paragraphs: ["Jangan melecehkan, mengirim spam atau ancaman, maupun meminta dan menyebarkan data pribadi tanpa izin. Bila seseorang tak ingin melanjutkan obrolan, hormati keputusannya."] },
      { heading: "Bicarakan tarombo dengan hati-hati", paragraphs: ["Satu cerita bisa berbeda dari cerita lainnya. Ceritakan konteks atau rujukannya jika tahu, dan jangan memastikan hubungan keturunan seseorang tanpa dasar."] },
      { heading: "Saat ada masalah", paragraphs: ["Tombol lapor dan blokir belum tersedia di aplikasi. Jika ada masalah, akhiri obrolan; kanal pengelola akan dicantumkan setelah resmi tersedia. Jangan membuat laporan palsu."] },
    ],
  },
  kontak: {
    title: "Kontak", eyebrow: "HUBUNGI PENGELOLA",
    description: "Kami belum mencantumkan alamat kontak karena kanal resmi pengelola belum ditetapkan.",
    sections: [
      { heading: "Kontak resmi", paragraphs: ["Email, nomor telepon, alamat badan usaha, dan kanal laporan belum tersedia. Informasi ini perlu ditetapkan pengelola sebelum pertanyaan privasi dan laporan penyalahgunaan dapat diterima."] },
      { heading: "Sementara itu", paragraphs: ["Jangan kirim data pribadi atau laporan sensitif lewat obrolan. Jika butuh panduan memakai fitur, kunjungi halaman Bantuan."] },
    ],
  },
};
