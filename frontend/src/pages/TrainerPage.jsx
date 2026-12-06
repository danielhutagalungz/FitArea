import { useEffect, useState } from "react"
import { useAuth, pesanError } from "../auth/AuthContext"
import DashShell from "../components/DashShell"
import GantiPassword from "../components/GantiPassword"
import { jamSingkat, tanggal, namaHari, hariIniStr } from "../util"
import { trainerService as ts } from "../services/trainerService"

const KATEGORI = ["yoga", "zumba", "spinning", "strength", "hiit", "boxing"]
const STATUS = ["dipesan", "hadir", "tidak_hadir"]
const KELAS_BARU = { nama_kelas: "", kategori_kelas: "yoga", level: "Semua Level" }
const SESI_BARU = { class_id: "", tanggal: "", jam_mulai: "", jam_selesai: "", kuota: "" }

const terisi = (s) => (s.bookings || []).filter((b) => ["dipesan", "hadir"].includes(b.status_booking)).length

/* Formulir kelas (dipakai untuk tambah & ubah) */
function FormKelas({ nilai, set, onSubmit, label, onBatal }) {
  return (
    <form className="dash-form" onSubmit={onSubmit}>
      <label>Nama kelas
        <input required value={nilai.nama_kelas} onChange={(e) => set({ ...nilai, nama_kelas: e.target.value })} />
      </label>
      <div className="form-baris">
        <label>Kategori
          <select value={nilai.kategori_kelas} onChange={(e) => set({ ...nilai, kategori_kelas: e.target.value })}>
            {KATEGORI.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <label>Level
          <input required value={nilai.level} onChange={(e) => set({ ...nilai, level: e.target.value })} />
        </label>
      </div>
      <div className="form-aksi">
        <button type="submit" className="btn-sm">{label}</button>
        {onBatal && <button type="button" className="btn-sm ghost" onClick={onBatal}>Batal</button>}
      </div>
    </form>
  )
}

/* Formulir jadwal/sesi (dipakai untuk tambah & ubah) */
function FormSesi({ nilai, set, onSubmit, label, kelas, onBatal }) {
  const ubah = (k) => (e) => set({ ...nilai, [k]: e.target.value })
  return (
    <form className="dash-form" onSubmit={onSubmit}>
      {kelas && (
        <label>Kelas
          <select required value={nilai.class_id} onChange={ubah("class_id")}>
            <option value="">Pilih kelas</option>
            {kelas.map((c) => <option key={c.id} value={c.id}>{c.nama_kelas}</option>)}
          </select>
        </label>
      )}
      <div className="form-baris">
        <label>Tanggal<input type="date" required min={hariIniStr()} value={nilai.tanggal} onChange={ubah("tanggal")} /></label>
        <label>Kuota<input type="number" min="1" required value={nilai.kuota} onChange={ubah("kuota")} /></label>
      </div>
      <div className="form-baris">
        <label>Jam mulai<input type="time" required value={nilai.jam_mulai} onChange={ubah("jam_mulai")} /></label>
        <label>Jam selesai<input type="time" required value={nilai.jam_selesai} onChange={ubah("jam_selesai")} /></label>
      </div>
      <div className="form-aksi">
        <button type="submit" className="btn-sm">{label}</button>
        {onBatal && <button type="button" className="btn-sm ghost" onClick={onBatal}>Batal</button>}
      </div>
    </form>
  )
}

/* Dashboard trainer: mengatur kelas & jadwal sendiri, serta kehadiran peserta. Endpoint: services/trainerService.js */
export default function TrainerPage() {
  const { user } = useAuth()
  const [data, setData] = useState({ trainer: null, classes: [] })
  const [memuat, setMemuat] = useState(true)
  const [info, setInfo] = useState({ text: "", type: "" })
  const [versi, setVersi] = useState(0)
  const [kelas, setKelas] = useState(KELAS_BARU)
  const [sesi, setSesi] = useState(SESI_BARU)
  const [editKelas, setEditKelas] = useState(null) // { id, ...nilai }
  const [editSesi, setEditSesi] = useState(null)

  useEffect(() => {
    let batal = false
    ts.jadwal()
      .then((res) => { if (!batal) setData({ trainer: res.data.trainer || null, classes: res.data.classes || [] }) })
      .catch((err) => { if (!batal) setInfo({ text: pesanError(err, "Jadwal gagal dimuat."), type: "error" }) })
      .finally(() => { if (!batal) setMemuat(false) })
    return () => { batal = true }
  }, [versi])

  async function jalankan(request, cadangan, sesudah) {
    try {
      const res = await request()
      setInfo({ text: res.data?.message || "Berhasil disimpan.", type: "success" })
      sesudah?.()
      setVersi((x) => x + 1)
    } catch (err) {
      setInfo({ text: pesanError(err, cadangan), type: "error" })
    }
  }
  const kirim = (request, cadangan, sesudah) => (e) => { e.preventDefault(); jalankan(request, cadangan, sesudah) }

  const hariIni = hariIniStr()
  const urut = (a, b) => (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai)

  // Fungsi biasa (bukan komponen) supaya state <details> dan fokus input tidak hilang saat render ulang
  function barisSesi(s) {
    const sedangEdit = editSesi?.id === s.id
    return (
      <details className="sesi" key={s.id}>
        <summary>
          <span>{namaHari(s.tanggal)}, {tanggal(s.tanggal)}<small>{jamSingkat(s.jam_mulai)} - {jamSingkat(s.jam_selesai)}</small></span>
          <small>{terisi(s)} / {s.kuota} peserta</small>
        </summary>

        {sedangEdit ? (
          <FormSesi nilai={editSesi} set={setEditSesi} label="Simpan perubahan" onBatal={() => setEditSesi(null)}
            onSubmit={kirim(() => ts.ubahSesi(s.id, editSesi), "Gagal mengubah jadwal.", () => setEditSesi(null))} />
        ) : (
          <div className="form-aksi">
            <button className="btn-sm ghost" onClick={() => setEditSesi({ id: s.id, tanggal: s.tanggal, jam_mulai: jamSingkat(s.jam_mulai), jam_selesai: jamSingkat(s.jam_selesai), kuota: s.kuota })}>Ubah jadwal</button>
            <button className="btn-sm ghost" onClick={() => window.confirm("Hapus jadwal ini?") && jalankan(() => ts.hapusSesi(s.id), "Jadwal tidak bisa dihapus.")}>Hapus</button>
          </div>
        )}

        {(s.bookings || []).length === 0 && <p className="kosong">Belum ada peserta.</p>}
        <ul className="list">
          {(s.bookings || []).filter((b) => b.status_booking !== "dibatalkan").map((b) => (
            <li key={b.id}>
              <span>{b.users?.nama}<small>{b.users?.no_hp || "-"}</small></span>
              <select value={b.status_booking} onChange={(e) => jalankan(() => ts.ubahStatusBooking(b.id, e.target.value), "Gagal memperbarui status.")} aria-label={`Status ${b.users?.nama}`}>
                {STATUS.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </li>
          ))}
        </ul>
      </details>
    )
  }

  return (
    <DashShell peran="Trainer" judul={`Halo, ${user.nama}`} sub={data.trainer ? `Spesialisasi: ${data.trainer.spesialisasi} · kamu yang mengatur kelas dan jadwalmu.` : "Atur kelas, jadwal, dan peserta kamu."}>
      {info.text && <p className={"join-msg " + info.type} role="status">{info.text}</p>}

      <div className="dash-cols">
        <section className="panel">
          <h2>Buat kelas baru</h2>
          <FormKelas nilai={kelas} set={setKelas} label="Tambah kelas"
            onSubmit={kirim(() => ts.buatKelas(kelas), "Gagal membuat kelas.", () => setKelas(KELAS_BARU))} />
        </section>
        <section className="panel">
          <h2>Tambah jadwal</h2>
          {data.classes.length === 0 && !memuat
            ? <p className="kosong">Buat kelas dulu, lalu tambahkan jadwalnya di sini.</p>
            : <FormSesi nilai={sesi} set={setSesi} label="Tambah jadwal" kelas={data.classes}
                onSubmit={kirim(() => ts.buatSesi(sesi), "Gagal menambah jadwal.", () => setSesi(SESI_BARU))} />}
        </section>
      </div>

      {memuat && <p className="kosong">Memuat jadwal...</p>}
      {!memuat && data.classes.length === 0 && <p className="kosong">Belum ada kelas yang kamu ampu.</p>}

      {data.classes.map((c) => {
        const semua = [...(c.class_sessions || [])].sort(urut)
        const mendatang = semua.filter((s) => s.tanggal >= hariIni)
        const lalu = semua.filter((s) => s.tanggal < hariIni).reverse()
        const sedangEdit = editKelas?.id === c.id
        return (
          <section className="panel" key={c.id}>
            {sedangEdit ? (
              <FormKelas nilai={editKelas} set={setEditKelas} label="Simpan perubahan" onBatal={() => setEditKelas(null)}
                onSubmit={kirim(() => ts.ubahKelas(c.id, { nama_kelas: editKelas.nama_kelas, kategori_kelas: editKelas.kategori_kelas, level: editKelas.level }), "Gagal mengubah kelas.", () => setEditKelas(null))} />
            ) : (
              <div className="kelas-head">
                <div>
                  <h2>{c.nama_kelas}</h2>
                  <p className="kosong">Kategori: {c.kategori_kelas} · Level: {c.level}</p>
                </div>
                <span className="aksi-ganda">
                  <button className="btn-sm ghost" onClick={() => setEditKelas({ id: c.id, nama_kelas: c.nama_kelas, kategori_kelas: c.kategori_kelas, level: c.level })}>Ubah kelas</button>
                  <button className="btn-sm ghost" onClick={() => window.confirm(`Hapus kelas ${c.nama_kelas}?`) && jalankan(() => ts.hapusKelas(c.id), "Kelas tidak bisa dihapus.")}>Hapus</button>
                </span>
              </div>
            )}

            <h3>Jadwal mendatang ({mendatang.length})</h3>
            {mendatang.length === 0 && <p className="kosong">Belum ada jadwal mendatang.</p>}
            {mendatang.map((s) => barisSesi(s))}

            {lalu.length > 0 && (
              <details className="riwayat">
                <summary>Riwayat jadwal ({lalu.length})</summary>
                {lalu.map((s) => barisSesi(s))}
              </details>
            )}
          </section>
        )
      })}

      <GantiPassword role="trainer" />
    </DashShell>
  )
}
