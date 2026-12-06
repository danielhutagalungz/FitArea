import { useLayoutEffect, useMemo, useRef, useState } from "react"
import { Link } from "../router/Router"
import { usePublik } from "../services/publik"
import { hariIniStr, tambahHari, namaHari, tanggalPendek, jamSingkat } from "../util"

const BATAS_BARIS = 5

/* Jadwal 7 hari ke depan, dibaca dari tabel class_sessions */
export default function Jadwal() {
  const { data: { sessions }, loading, error } = usePublik()
  const [hari, setHari] = useState("Semua")
  const [semua, setSemua] = useState(false)
  const toggleRef = useRef(null)
  const topSebelum = useRef(null)

  const rows = useMemo(() => {
    const awal = hariIniStr()
    const akhir = tambahHari(awal, 6)
    return sessions
      .filter((s) => s.tanggal >= awal && s.tanggal <= akhir)
      .sort((a, b) => (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai))
      .map((s) => ({
        id: s.id, hari: namaHari(s.tanggal), tgl: tanggalPendek(s.tanggal), jam: `${jamSingkat(s.jam_mulai)} - ${jamSingkat(s.jam_selesai)}`,
        kelas: s.classes?.nama_kelas, trainer: s.classes?.trainers?.users?.nama || "-", kuota: s.kuota,
      }))
  }, [sessions])

  const daftarHari = ["Semua", ...new Set(rows.map((r) => r.hari))]
  const hasil = hari === "Semua" ? rows : rows.filter((d) => d.hari === hari)
  const perluTombol = hasil.length > BATAS_BARIS
  const tampil = perluTombol && !semua ? hasil.slice(0, BATAS_BARIS) : hasil
  const labelHari = hari === "Semua" ? "7 hari ke depan" : hari

  // Jaga posisi tombol di layar setelah tabel memendek/memanjang
  useLayoutEffect(() => {
    if (topSebelum.current === null) return
    const selisih = toggleRef.current.getBoundingClientRect().top - topSebelum.current
    topSebelum.current = null
    if (selisih !== 0) window.scrollBy({ top: selisih, left: 0, behavior: "instant" })
  }, [semua])

  return (
    <section className="jadwal" id="jadwal">
      <h2>Jadwal Kelas</h2>
      <p className="sub">Sesi kelas 7 hari ke depan. <Link to="/member" className="link-aksen">Masuk sebagai member untuk booking</Link></p>

      <div className="filter" id="filter">
        {daftarHari.map((h) => (
          <button key={h} className={hari === h ? "aktif" : undefined} onClick={() => { setHari(h); setSemua(false) }}>
            {h}
          </button>
        ))}
      </div>

      <div className="tabel-wrap">
        <table>
          <thead>
            <tr><th>Hari</th><th>Jam</th><th>Kelas</th><th>Trainer</th><th>Kuota</th></tr>
          </thead>
          <tbody id="isi-jadwal">
            {hasil.length === 0 ? (
              <tr><td colSpan="5" className="kosong">{loading ? "Memuat jadwal..." : error ? "Jadwal belum dapat dimuat." : "Belum ada kelas di hari ini."}</td></tr>
            ) : (
              tampil.map((d) => (
                <tr key={d.id}>
                  <td data-label="Hari"><span className="badge-hari">{d.hari}</span> <small className="tgl-kecil">{d.tgl}</small></td>
                  <td data-label="Jam">{d.jam}</td>
                  <td data-label="Kelas" className="nama-kelas">{d.kelas}</td>
                  <td data-label="Trainer">{d.trainer}</td>
                  <td data-label="Kuota">{d.kuota} kursi</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="area-toggle">
        <button
          ref={toggleRef}
          className={"toggle-jadwal" + (perluTombol && semua ? " terbuka" : "")}
          id="toggle-jadwal"
          type="button"
          style={{ display: perluTombol ? "inline-flex" : "none" }}
          onClick={() => {
            topSebelum.current = toggleRef.current.getBoundingClientRect().top
            setSemua((s) => !s)
          }}
        >
          <span className="teks-tombol">{semua ? "Tampilkan Lebih Sedikit" : "Lihat Selengkapnya"}</span>
          <span className="panah">&#9660;</span>
        </button>
      </div>

      <p className="info-jumlah" id="info-jumlah">
        {hasil.length === 0 ? "" : "Menampilkan " + tampil.length + " dari " + hasil.length + " kelas (" + labelHari + ")"}
      </p>
    </section>
  )
}
