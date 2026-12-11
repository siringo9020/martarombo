import Link from "next/link";

export default function NotFound() {
  return <main className="page-shell"><div className="not-found"><span className="eyebrow">HALAMAN TIDAK DITEMUKAN</span><h1>Jalannya belum sampai ke sini.</h1><p>Halaman yang Anda cari mungkin belum tersedia atau alamatnya berubah.</p><div><Link className="button button-primary" href="/">Kembali ke Beranda</Link><Link className="button button-outline" href="/pengetahuan">Jelajahi Pengetahuan</Link></div></div></main>;
}
