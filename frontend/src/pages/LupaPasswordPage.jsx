import { useState } from "react"
import { Link } from "../router/Router"
import { pesanError } from "../auth/AuthContext"
import { authService } from "../services/authService"
import PageShell from "../components/PageShell"

/* Lupa password (member & trainer): verifikasi ID + nomor HP terdaftar, lalu menunggu persetujuan admin. */
export default function LupaPasswordPage() {
  const [v, setV] = useState({ login_id: "", no_hp: "", password_baru: "", ulang: "" })
  const [msg, setMsg] = useState({ text: "", type: "" })
  const [loading, setLoading] = useState(false)
  const [lihat, setLihat] = useState(false)
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    if (v.password_baru.length < 6) return setMsg({ text: "Password baru minimal 6 karakter.", type: "error" })
    if (v.password_baru !== v.ulang) return setMsg({ text: "Konfirmasi password tidak sama.", type: "error" })
    setLoading(true)
    try {
      const res = await authService.lupaPassword({ login_id: v.login_id.trim(), no_hp: v.no_hp.replace(/[\s-]/g, ""), password_baru: v.password_baru })
      setMsg({ text: res.data?.message || "Permintaan terkirim.", type: "success" })
      setV({ login_id: "", no_hp: "", password_baru: "", ulang: "" })
    } catch (er) {
      setMsg({ text: pesanError(er, "Gagal mengirim permintaan."), type: "error" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageShell>
      <section className="login">
        <form className="join-form login-card" onSubmit={submit}>
          <div className="join-head">
            <div>
              <h1 className="login-judul">Lupa sandi</h1>
              <p className="login-sub">Masukkan ID dan nomor HP yang terdaftar. Password baru berlaku setelah admin menyetujui.</p>
            </div>
          </div>
          <label>ID<input required autoCapitalize="none" value={v.login_id} onChange={set("login_id")} /></label>
          <label>No. HP terdaftar<input required type="tel" placeholder="08xxxxxxxxxx" value={v.no_hp} onChange={set("no_hp")} /></label>
          <div className="join-row">
            <label>Password baru<input required type={lihat ? "text" : "password"} autoComplete="new-password" value={v.password_baru} onChange={set("password_baru")} /></label>
            <label>Ulangi password<input required type={lihat ? "text" : "password"} autoComplete="new-password" value={v.ulang} onChange={set("ulang")} /></label>
          </div>
          <label className="join-check"><input type="checkbox" checked={lihat} onChange={(e) => setLihat(e.target.checked)} /><span>Tampilkan kata sandi</span></label>
          <button type="submit" className="join-btn" disabled={loading}>{loading ? "Memproses..." : "Kirim permintaan"}</button>
          <p className={"join-msg " + msg.type} role="status">{msg.text}</p>
          <p className="login-alt"><Link to="/login">Kembali ke login</Link></p>
        </form>
      </section>
    </PageShell>
  )
}
