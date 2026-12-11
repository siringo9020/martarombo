export type InfoSection = { heading: string; paragraphs: string[]; bullets?: string[] };
export type InfoPage = { title: string; eyebrow: string; description: string; sections: InfoSection[] };

export const staticPages: Record<string, InfoPage> = {
  tentang: {
    title: "Tentang Martarombo", eyebrow: "KENALI MARTAROMBO",
    description: "Martarombo adalah ruang percakapan daring untuk orang Batak, dengan katalog marga dan pengetahuan budaya yang dapat terus dikembangkan.",
    sections: [
      { heading: "Apa itu Martarombo?", paragraphs: ["Martarombo mempertemukan pengunjung melalui identitas puak, marga, dan nomor sementara. Pengunjung dapat berbincang dengan anggota yang sedang online, sementara katalog dan Knowledge Base menyediakan titik awal untuk mengenal budaya Batak."] },
      { heading: "Tujuan dan arah", paragraphs: ["Kami ingin menyediakan ruang yang hangat untuk saling menyapa, bertukar cerita, dan mengenal akar budaya tanpa mengharuskan orang membuat akun konvensional. Katalog mencakup enam puak Batak dan dapat diperluas seiring bertambahnya materi."] },
      { heading: "Cara kami memandang tarombo", paragraphs: ["Cerita tarombo dapat memiliki versi berbeda. Martarombo menampilkan materi yang tersedia beserta konteks sumbernya jika ada. Katalog marga sendiri tidak membuktikan hubungan kekerabatan seseorang."] },
      { heading: "Bergabung dalam percakapan", paragraphs: ["Pilih jenis kelamin, puak, dan marga di beranda untuk memperoleh identitas sementara. Setelah itu Anda dapat melihat anggota online dan memulai percakapan."] },
    ],
  },
  bantuan: {
    title: "Bantuan", eyebrow: "PANDUAN PENGGUNA",
    description: "Cara masuk, melihat anggota online, memulai chat, dan menggunakan panggilan di Martarombo.",
    sections: [
      { heading: "Bagaimana cara memulai?", paragraphs: ["Di beranda, pilih jenis kelamin, salah satu dari enam puak, lalu marga. Tekan ‘Masuk dan Mulai Percakapan’. Martarombo membuat sesi Anonymous Auth dan identitas marga plus tiga digit secara otomatis."] },
      { heading: "Berapa lama identitas berlaku?", paragraphs: ["Identitas sementara berlaku 24 jam dan diperbarui ketika Anda aktif. Bila sesi atau identitas kedaluwarsa, pilih lagi puak, marga, dan jenis kelamin."] },
      { heading: "Bagaimana menemukan teman bicara?", paragraphs: ["Daftar online menunjukkan anggota yang terhubung melalui Supabase Realtime Presence. Anda dapat memfilter puak, mencari marga, lalu menekan tombol chat di samping identitas yang ingin diajak bicara. Dua anggota virtual semarga selalu tersedia untuk chat teks dan tidak menyediakan panggilan."] },
      { heading: "Chat dan panggilan", paragraphs: ["Chat antarpengunjung memakai Realtime Broadcast. Untuk panggilan audio atau video, pilih ikon panggilan pada anggota manusia yang online. Browser akan meminta izin mikrofon atau kamera. Penerima dapat menerima atau menolak panggilan."] },
      { heading: "Jika koneksi terputus", paragraphs: ["Periksa jaringan, izin browser, dan perangkat. Muat ulang halaman bila daftar online tidak pulih. Panggilan di beberapa jaringan dapat memerlukan relay TURN; ketika relay belum tersedia, koneksi media mungkin gagal walaupun undangan terkirim."] },
      { heading: "Apakah percakapan disimpan?", paragraphs: ["Martarombo tidak membuat riwayat chat permanen dalam database aplikasi. Pesan yang tampil disimpan dalam memori browser selama sesi aktif. Menutup sesi atau halaman dapat menghilangkan riwayat lokal tersebut."] },
    ],
  },
  privasi: {
    title: "Kebijakan Privasi", eyebrow: "INFORMASI DATA",
    description: "Penjelasan tentang identitas sementara, komunikasi Realtime, serta batas pemrosesan data Martarombo.",
    sections: [
      { heading: "Pengelola dan kontak resmi", paragraphs: ["Nama badan usaha, alamat resmi, dan kontak privasi belum disediakan. Informasi resmi akan dicantumkan di halaman Kontak setelah ditetapkan pengelola."] },
      { heading: "Data yang digunakan", paragraphs: ["Martarombo menggunakan Supabase Anonymous Auth untuk membuat pengenal sesi. Identitas sementara menyimpan puak dan marga yang dipilih, jenis kelamin, nomor publik tiga digit, waktu aktivitas terakhir, serta waktu kedaluwarsa. Browser dan penyedia infrastruktur dapat memproses data teknis seperti alamat IP, waktu akses, dan log koneksi sesuai konfigurasi layanan mereka."] },
      { heading: "Presence dan komunikasi", paragraphs: ["Saat terhubung, identitas publik dan status online dibagikan melalui Supabase Realtime Presence. Chat antarpengunjung memakai Broadcast sementara; pesan tidak disimpan sebagai tabel riwayat permanen di PostgreSQL aplikasi. Panggilan audio/video memakai WebRTC, dan Martarombo tidak menyediakan perekaman panggilan. Data signaling dan media tetap diproses sementara oleh browser serta layanan koneksi yang digunakan."] },
      { heading: "Knowledge Base dan anggota virtual", paragraphs: ["Materi pengetahuan yang dibuka berasal dari Knowledge Base Martarombo. Percakapan dengan anggota virtual diproses oleh engine lokal di server menggunakan konteks yang dikirim dari browser. Riwayat percakapan tidak otomatis menjadi entri pengetahuan dan tidak disimpan dalam tabel chat aplikasi."] },
      { heading: "Masa berlaku dan retensi", paragraphs: ["Identitas aktif diperpanjang hingga 24 jam setelah aktivitas. Kedaluwarsa tidak berarti semua catatan teknis penyedia infrastruktur otomatis terhapus. Retensi log Supabase, hosting, atau layanan jaringan mengikuti pengaturan dan kebijakan penyedia yang berlaku; rinciannya perlu ditetapkan pengelola sebelum peluncuran publik."] },
      { heading: "Permintaan terkait data", paragraphs: ["Untuk pertanyaan akses, koreksi, atau penghapusan data, hubungi pengelola melalui kanal resmi yang akan dicantumkan pada halaman Kontak. Jangan kirim data pribadi sensitif melalui chat publik atau kepada pengunjung yang tidak dikenal."] },
    ],
  },
  "syarat-ketentuan": {
    title: "Syarat dan Ketentuan", eyebrow: "ATURAN PENGGUNAAN",
    description: "Ketentuan dasar penggunaan ruang percakapan dan materi pengetahuan Martarombo.",
    sections: [
      { heading: "Penerimaan dan kelayakan", paragraphs: ["Dengan memakai Martarombo, pengunjung menyetujui aturan ruang percakapan ini dan bertanggung jawab atas penggunaan perangkat serta koneksinya. Identitas marga dan nomor bersifat sementara, bukan bukti identitas pribadi atau hubungan keluarga."] },
      { heading: "Percakapan yang aman", paragraphs: ["Pengunjung dilarang melakukan pelecehan, ancaman, diskriminasi, penipuan, spam, penyebaran malware, atau membagikan data pribadi orang lain tanpa izin. Hormati perbedaan adat, puak, marga, dan versi tarombo."] },
      { heading: "Materi budaya", paragraphs: ["Materi Knowledge Base dapat berasal dari beragam sumber dan versi. Informasi tersebut tidak menjadi pengesahan silsilah pribadi. Jangan menyajikan dugaan hubungan genealogis sebagai kepastian."] },
      { heading: "Pelaporan dan penghentian", paragraphs: ["Fitur pelaporan atau pemblokiran dalam aplikasi belum tersedia. Bila terjadi penyalahgunaan, hentikan percakapan dan gunakan kanal kontak resmi setelah tersedia. Pengelola dapat membatasi akses sesuai kemampuan teknis yang tersedia; kebijakan moderasi terperinci belum ditetapkan."] },
      { heading: "Ketersediaan dan perubahan", paragraphs: ["Layanan dapat berubah atau terganggu, termasuk akibat jaringan, izin perangkat, atau infrastruktur pihak ketiga. Ketentuan ini dapat diperbarui; perubahan penting perlu diumumkan melalui situs. Kontak resmi pengelola masih menunggu penetapan."] },
    ],
  },
  "pedoman-komunitas": {
    title: "Pedoman Komunitas", eyebrow: "RUANG YANG SALING MENGHORMATI",
    description: "Prinsip percakapan yang menjaga Martarombo tetap hangat dan aman bagi semua puak Batak.",
    sections: [
      { heading: "Saling menghormati", paragraphs: ["Sapa anggota lain dengan baik. Perbedaan puak, marga, agama, gender, dan pendapat tidak boleh menjadi alasan penghinaan atau diskriminasi."] },
      { heading: "Jaga batas pribadi", paragraphs: ["Jangan melakukan pelecehan, spam, ancaman, atau meminta dan menyebarkan data pribadi tanpa izin. Hentikan percakapan bila lawan bicara tidak ingin melanjutkan."] },
      { heading: "Bicarakan tarombo dengan hati-hati", paragraphs: ["Berbagai versi cerita dapat berdampingan. Sebutkan sumber atau konteks bila diketahui dan hindari menyatakan hubungan keturunan seseorang tanpa dasar yang memadai."] },
      { heading: "Saat ada masalah", paragraphs: ["Fitur report dan block di dalam aplikasi belum tersedia. Tutup percakapan dan gunakan kanal kontak resmi ketika telah diumumkan. Jangan mengirim laporan palsu atau menyalahgunakan proses penanganan."] },
    ],
  },
  kontak: {
    title: "Kontak", eyebrow: "HUBUNGI PENGELOLA",
    description: "Informasi kontak resmi Martarombo akan ditampilkan setelah ditetapkan oleh pengelola.",
    sections: [
      { heading: "Kontak resmi", paragraphs: ["Alamat email, nomor telepon, alamat badan usaha, dan kanal pelaporan resmi belum tersedia. Pengelola perlu mengisi informasi ini sebelum peluncuran publik agar pertanyaan privasi dan laporan penyalahgunaan dapat ditangani."] },
      { heading: "Sementara itu", paragraphs: ["Jangan mengirim data pribadi atau laporan sensitif kepada anggota lain di ruang percakapan. Untuk masalah koneksi dan penggunaan fitur, lihat halaman Bantuan."] },
    ],
  },
};
