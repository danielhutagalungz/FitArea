import { usePublik } from "../services/publik"

/* Profil gym (halaman publik) */
export default function Tentang() {
  const { data: { trainers, sessions }, loading } = usePublik()
  const kelas = new Set(sessions.map((s) => s.classes?.nama_kelas).filter(Boolean)).size
  const angka = (n) => (loading ? "…" : n)
  const fakta = [
    [angka(trainers.length), "Trainer bersertifikat"],
    [angka(kelas), "Program kelas"],
    ["05.00–23.00", "Jam buka Senin–Sabtu"],
  ]
  return (
    <section className="tentang" id="tentang">
      <div className="tentang-isi">
        <div className="tentang-teks">
          <h2>Tentang FitArea</h2>
          <p>
            FitArea adalah pusat kebugaran di kawasan Kampus USU, Medan. Kami menyediakan area angkat beban
            lengkap, studio kelas grup, locker, dan shower, dengan pelatih yang siap membimbing dari level
            pemula sampai lanjutan.
          </p>
          <p>
            Pilih paket yang cocok, bayar online, booking kelas lewat akun member, lalu check-in setiap
            kali datang. Semua tercatat rapi supaya progres latihanmu mudah dipantau.
          </p>
        </div>
        <dl className="tentang-fakta">
          {fakta.map(([n, l]) => (
            <div key={l}><dd>{n}</dd><dt>{l}</dt></div>
          ))}
        </dl>
      </div>
    </section>
  )
}
