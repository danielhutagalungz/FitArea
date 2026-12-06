import { useEffect, useState } from "react"
import { pesanError } from "../auth/AuthContext"
import { authService } from "../services/authService"
import { useNotif } from "./Notifikasi"
import { waktu } from "../util"

const LABEL_STATUS = { menunggu: "Menunggu persetujuan admin", disetujui: "Disetujui", ditolak: "Ditolak", dibatalkan: "Dibatalkan" }
const KELAS_STATUS = { menunggu: "warn", disetujui: "ok", ditolak: "off", dibatalkan: "off" }
const KOSONG = { lama: "", baru: "", ulang: "" }

/* Ganti password untuk semua peran.
   - admin            : langsung berubah
   - member & trainer : mengirim PERMINTAAN, password baru berlaku setelah admin menyetujui */
export default function GantiPassword({ role }) {
  const perluPersetujuan = role !== "admin"
  const notif = useNotif()
  const [v, setV] = useState(KOSONG)
  const [lihat, setLihat] = useState(false)
  const [err, setErr] = useState("")
  const [kirim, setKirim] = useState(false)
  const [riwayat, setRiwayat] = useState([])
  const [versi, setVersi] = useState(0)

  useEffect(() => {
    if (!perluPersetujuan) return
    let batal = false
    authService.permintaanSaya()
      .then((res) => { if (!batal) setRiwayat(res.data || []) })
      .catch(() => { /* status permintaan opsional, abaikan bila gagal */ })
    return () => { batal = true }
  }, [perluPersetujuan, versi])

  const menunggu = riwayat.find((r) => r.status === "menunggu")
  const terakhir = riwayat[0]
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setErr("")
    if (v.baru.length < 6) return setErr("Password baru minimal 6 karakter.")
    if (v.baru !== v.ulang) return setErr("Konfirmasi password baru tidak sama.")
    if (v.baru === v.lama) return setErr("Password baru tidak boleh sama dengan password lama.")
    setKirim(true)
    try {
      const res = await authService.gantiPassword(v.lama, v.baru)
      notif(res.data?.message || "Berhasil.", { judul: perluPersetujuan ? "Permintaan terkirim" : "Password diganti" })
      setV(KOSONG)
      setVersi((x) => x + 1)
    } catch (er) {
      setErr(pesanError(er, "Gagal mengganti password."))
    } finally {
      setKirim(false)
    }
  }

  async function batalkan() {
    try {
      const res = await authService.batalkanPermintaan(menunggu.id)
      notif(res.data?.message || "Permintaan dibatalkan.")
      setVersi((x) => x + 1)
    } catch (er) {
      setErr(pesanError(er, "Gagal membatalkan permintaan."))
    }
  }

  return (
    <section className="panel" id="ganti-password">
      <h2>Ganti password</h2>
      <p className="kosong">
        {perluPersetujuan
          ? "Permintaan ganti password harus disetujui admin. Selama belum disetujui, kamu tetap masuk dengan password lama."
          : "Password akan langsung diganti setelah password lama dikonfirmasi."}
      </p>

      {perluPersetujuan && terakhir && (
        <div className="status-permintaan">
          <span className={"badge " + KELAS_STATUS[terakhir.status]}>{LABEL_STATUS[terakhir.status]}</span>
          <small>Diajukan {waktu(terakhir.created_at)}{terakhir.diproses_at && terakhir.status !== "menunggu" ? ` · diproses ${waktu(terakhir.diproses_at)}` : ""}</small>
          {terakhir.catatan_admin && <small>Catatan admin: {terakhir.catatan_admin}</small>}
          {menunggu && <button type="button" className="btn-sm ghost" onClick={batalkan}>Batalkan permintaan</button>}
        </div>
      )}

      <form className="dash-form" onSubmit={submit}>
        <label>Password lama
          <input type={lihat ? "text" : "password"} autoComplete="current-password" required value={v.lama} onChange={set("lama")} />
        </label>
        <div className="form-baris">
          <label>Password baru
            <input type={lihat ? "text" : "password"} autoComplete="new-password" minLength={6} required value={v.baru} onChange={set("baru")} />
          </label>
          <label>Ulangi password baru
            <input type={lihat ? "text" : "password"} autoComplete="new-password" minLength={6} required value={v.ulang} onChange={set("ulang")} />
          </label>
        </div>
        <label className="cek"><input type="checkbox" checked={lihat} onChange={(e) => setLihat(e.target.checked)} /> Tampilkan password</label>
        {err && <p className="form-err" role="alert">{err}</p>}
        <button type="submit" className="btn-sm" disabled={kirim}>
          {kirim ? "Memproses..." : perluPersetujuan ? (menunggu ? "Perbarui permintaan" : "Kirim permintaan") : "Ganti password"}
        </button>
      </form>
    </section>
  )
}
