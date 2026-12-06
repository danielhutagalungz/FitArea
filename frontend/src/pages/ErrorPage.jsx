import { Link } from "../router/Router"
import PageShell from "../components/PageShell"

const ERRORS = {
  400: { judul: "Permintaan tidak valid", teks: "Ada yang kurang pas dengan permintaanmu. Periksa kembali lalu coba lagi." },
  401: { judul: "Perlu masuk dulu", teks: "Halaman ini hanya untuk member yang sudah login." },
  403: { judul: "Akses ditolak", teks: "Kamu tidak punya izin untuk membuka halaman ini." },
  404: { judul: "Halaman tidak ditemukan", teks: "Alamat yang kamu tuju tidak ada atau sudah dipindahkan." },
  408: { judul: "Waktu habis", teks: "Server terlalu lama merespons. Coba muat ulang sebentar lagi." },
  500: { judul: "Terjadi kesalahan di server", teks: "Maaf, ada yang tidak beres di sisi kami. Tim kami sedang menanganinya." },
  502: { judul: "Gateway bermasalah", teks: "Server menerima respons yang tidak valid. Coba lagi sebentar lagi." },
  503: { judul: "Layanan sedang istirahat", teks: "Kami sedang pemeliharaan atau server sedang penuh. Coba lagi nanti." },
  505: { judul: "Versi HTTP tidak didukung", teks: "Server tidak mendukung versi protokol HTTP yang dipakai permintaanmu." },
}

export default function ErrorPage({ code = 404, pesan }) {
  const kode = ERRORS[code] ? Number(code) : 404
  const e = ERRORS[kode]
  const server = kode >= 500

  return (
    <PageShell>
      <section className="err" aria-labelledby="errJudul">
        <p className="err-kode" aria-hidden="true">{kode}</p>
        <h1 id="errJudul" className="err-judul">{e.judul}</h1>
        <p className="err-teks">{pesan || e.teks}</p>

        <div className="err-aksi">
          <Link to="/" className="btn btn-primary">Kembali ke beranda</Link>
          {server ? (
            <button type="button" className="btn btn-outline" onClick={() => window.location.reload()}>Muat ulang</button>
          ) : (
            <Link to="/#membership" className="btn btn-outline">Lihat paket</Link>
          )}
        </div>

        <p className="err-bantuan">
          Masih bermasalah? Hubungi kami di <a href="https://wa.me/6282226585215">WhatsApp 0822-2658-5215</a>
        </p>
      </section>
    </PageShell>
  )
}
