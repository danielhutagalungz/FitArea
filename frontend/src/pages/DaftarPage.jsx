import { useState } from "react"
import { Link, Redirect, useLocation, useNavigate } from "../router/Router"
import { useAuth } from "../auth/AuthContext"
import { landingFor } from "../auth/roles"
import { usePublik, usePublikMuat } from "../services/publik"
import { memberService } from "../services/memberService"
import { bayarTagihan } from "../services/pembayaran"
import { useNotif } from "../components/Notifikasi"
import PageShell from "../components/PageShell"
import { rupiah, labelDurasi } from "../util"
import { ID_REGEX } from "../fitur"

const rules = {
  nama: (v) => (v.trim().length < 3 ? "Nama minimal 3 karakter." : ""),
  login_id: (v) => (ID_REGEX.test(v.trim()) ? "" : "ID 4–20 karakter: huruf, angka, atau underscore (_)."),
  no_hp: (v) => (/^(\+62|62|0)8[0-9]{8,11}$/.test(v.replace(/[\s-]/g, "")) ? "" : "Gunakan nomor Indonesia, contoh 081234567890."),
  alamat: (v) => (v.trim().length < 5 ? "Alamat minimal 5 karakter." : ""),
  password: (v) => (v.length < 6 ? "Kata sandi minimal 6 karakter." : ""),
}
const URUTAN = [...Object.keys(rules), "konfirmasi"]

/* Registrasi akun member (POST /auth/register). Member WAJIB membeli paket: setelah akun dibuat,
   paket dibeli (POST /member/memberships) dan notifikasi "pembayaran berhasil" ditampilkan. */
export default function DaftarPage() {
  const { user, loading: memuatSesi, register } = useAuth()
  const { data: { plans }, loading: memuatPaket } = usePublik()
  const { muatUlang } = usePublikMuat()
  const notif = useNotif()
  const { search } = useLocation()
  const navigate = useNavigate()
  const [paketId, setPaketId] = useState(() => new URLSearchParams(search).get("paket") || "")
  const plan = plans.find((p) => String(p.id) === String(paketId))
  const [sedangDaftar, setSedangDaftar] = useState(false) // cegah redirect otomatis saat pembelian paket masih berjalan

  const [v, setV] = useState({ nama: "", login_id: "", no_hp: "", alamat: "", password: "", konfirmasi: "" })
  const [err, setErr] = useState({})
  const [msg, setMsg] = useState("")
  const [loading, setLoading] = useState(false)
  const [lihat, setLihat] = useState(false)

  if (memuatSesi) return null
  if (user && !sedangDaftar) return <Redirect to={landingFor(user)} />

  const cek = (n, val, semua = v) => (n === "konfirmasi" ? (val === semua.password ? "" : "Konfirmasi kata sandi tidak sama.") : rules[n](val))
  const ubah = (n, val) => {
    setV((x) => ({ ...x, [n]: val }))
    if (err[n]) setErr((x) => ({ ...x, [n]: cek(n, val, { ...v, [n]: val }) }))
  }
  const blur = (n) => setErr((x) => ({ ...x, [n]: cek(n, v[n]) }))

  async function submit(e) {
    e.preventDefault()
    setMsg("")
    const hasil = Object.fromEntries(URUTAN.map((n) => [n, cek(n, v[n])]))
    hasil.paket = plan ? "" : "Pilih paket membership terlebih dahulu."
    setErr(hasil)
    if (hasil.paket || URUTAN.some((n) => hasil[n])) return
    setLoading(true)
    setSedangDaftar(true)
    const { konfirmasi, ...data } = v
    void konfirmasi
    const res = await register({ ...data, no_hp: data.no_hp.replace(/[\s-]/g, "") })
    if (!res.ok) {
      setSedangDaftar(false)
      setLoading(false)
      return setMsg(res.message)
    }
    try {
      const tagihan = await memberService.pesanPaket(plan.id) // membuat tagihan, lalu popup Midtrans
      const hasil = await bayarTagihan(tagihan.data.payment.id)
      muatUlang()
      if (hasil.lunas) notif(hasil.pesan, { judul: "Pembayaran berhasil" })
      else notif("Akunmu sudah dibuat. Selesaikan pembayaran dari dashboard untuk mengaktifkan paket.", { judul: "Menunggu pembayaran", jenis: "warn" })
    } catch (er) {
      setLoading(false)
      return setMsg((er.response?.data?.message || er.message || "Pembayaran belum dapat diproses.") + " Akunmu sudah dibuat; selesaikan pembayaran dari dashboard.")
    }
    navigate("/member")
  }

  const f = (name, extra = {}) => ({
    name, value: v[name], onChange: (e) => ubah(name, e.target.value), onBlur: () => blur(name), ...extra,
  })
  const L = ({ name, children }) => (
    <label className={err[name] ? "invalid" : undefined}>{children}<small>{err[name] || ""}</small></label>
  )

  return (
    <PageShell>
      <section className="login">
        <form className="join-form login-card daftar-card" noValidate onSubmit={submit}>
          <div className="join-head">
            <div>
              <h1 className="login-judul">Daftar</h1>
              <p className="login-sub">Buat akun member FitArea dan pilih paketmu</p>
            </div>
            <img src="/hiasan_icon.jpg" alt="" width="64" height="64" />
          </div>

          {L({ name: "nama", children: <>Nama lengkap<input type="text" autoComplete="name" placeholder="Contoh: Andi Pratama" {...f("nama")} /></> })}

          <div className="join-row">
            {L({ name: "login_id", children: <>ID (untuk login)<input type="text" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="Contoh: andi_01" maxLength={20} {...f("login_id")} /></> })}
            {L({ name: "no_hp", children: <>No. HP / WhatsApp<input type="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" {...f("no_hp")} /></> })}
          </div>

          {L({ name: "alamat", children: <>Alamat<input type="text" autoComplete="street-address" placeholder="Jl. ..., Medan" {...f("alamat")} /></> })}

          <div className="join-row">
            {L({ name: "password", children: <>Kata sandi<input type={lihat ? "text" : "password"} autoComplete="new-password" placeholder="Min. 6 karakter" {...f("password")} /></> })}
            {L({ name: "konfirmasi", children: <>Ulangi kata sandi<input type={lihat ? "text" : "password"} autoComplete="new-password" placeholder="Ulangi kata sandi" {...f("konfirmasi")} /></> })}
          </div>
          <label className="join-check">
            <input type="checkbox" checked={lihat} onChange={(e) => setLihat(e.target.checked)} />
            <span>Tampilkan kata sandi</span>
          </label>

          <label className={err.paket ? "invalid" : undefined}>Paket membership (wajib)
            <select name="paket" value={paketId} onChange={(e) => { setPaketId(e.target.value); setErr((x) => ({ ...x, paket: "" })) }}>
              <option value="">{memuatPaket ? "Memuat paket..." : "Pilih paket"}</option>
              {plans.map((p) => <option key={p.id} value={p.id}>{p.nama_paket} - {rupiah(p.harga)} / {labelDurasi(p.durasi_hari)}</option>)}
            </select>
            <small>{err.paket || ""}</small>
          </label>

          <p className="login-sub">Pembayaran diproses aman lewat Midtrans (transfer bank, e-wallet, QRIS, dll).</p>

          <button type="submit" className="join-btn" disabled={loading}>
            {loading ? "Memproses..." : plan ? `Daftar & bayar ${rupiah(plan.harga)}` : "Daftar & bayar"}
          </button>
          <p className={"join-msg" + (msg ? " error" : "")} role="alert">{msg}{msg && user && <> <Link to="/member">Ke dashboard</Link></>}</p>
          <p className="login-alt">Sudah punya akun? <Link to={"/login" + (search || "")}>Masuk</Link></p>
        </form>
      </section>
    </PageShell>
  )
}
