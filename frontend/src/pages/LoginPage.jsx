import { useState } from "react"
import { Link, Redirect, useLocation } from "../router/Router"
import { useAuth } from "../auth/AuthContext"
import { landingFor, amanNext } from "../auth/roles"
import PageShell from "../components/PageShell"

export default function LoginPage() {
  const { user, loading: memuatSesi, login } = useAuth()
  const { search } = useLocation()
  const next = new URLSearchParams(search).get("next")
  const [loginId, setLoginId] = useState("")
  const [pass, setPass] = useState("")
  const [lihat, setLihat] = useState(false)
  const [err, setErr] = useState({})
  const [msg, setMsg] = useState("")
  const [loading, setLoading] = useState(false)

  // Sudah login: ke dashboard sesuai peran
  if (memuatSesi) return null
  if (user) return <Redirect to={amanNext(next, user) || landingFor(user)} />

  async function submit(e) {
    e.preventDefault()
    setMsg("")
    const baru = {
      loginId: loginId.trim() ? "" : "ID wajib diisi.",
      pass: pass ? "" : "Kata sandi wajib diisi.",
    }
    setErr(baru)
    if (baru.loginId || baru.pass) return
    setLoading(true)
    const res = await login(loginId, pass)
    setLoading(false)
    if (!res.ok) setMsg(res.message) // jika berhasil, komponen ini ter-redirect otomatis
  }

  return (
    <PageShell>
      <section className="login">
        <form className="join-form login-card" noValidate onSubmit={submit}>
          <div className="join-head">
            <div>
              <h1 className="login-judul">Masuk</h1>
              <p className="login-sub">Masuk ke akun FitArea kamu</p>
            </div>
            <img src="/hiasan_icon.jpg" alt="" width="64" height="64" />
          </div>

          <label className={err.loginId ? "invalid" : undefined}>ID
            <input type="text" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="Masukkan ID kamu" value={loginId}
              onChange={(e) => setLoginId(e.target.value)} />
            <small>{err.loginId || ""}</small>
          </label>

          <label className={err.pass ? "invalid" : undefined}>Kata sandi
            <span className="pass-wrap">
              <input type={lihat ? "text" : "password"} autoComplete="current-password" placeholder="Kata sandi"
                value={pass} onChange={(e) => setPass(e.target.value)} />
              <button type="button" className="pass-toggle" onClick={() => setLihat((x) => !x)} aria-pressed={lihat}>
                {lihat ? "Sembunyi" : "Lihat"}
              </button>
            </span>
            <small>{err.pass || ""}</small>
          </label>

          <p className="login-alt"><Link to="/lupa-password">Lupa kata sandi?</Link></p>

          <button type="submit" className="join-btn" disabled={loading}>{loading ? "Memproses..." : "Masuk"}</button>
          <p className={"join-msg" + (msg ? " error" : "")} role="alert">{msg}</p>

          <p className="login-alt">Belum punya akun? <Link to={"/daftar" + (search || "")}>Daftar sekarang</Link></p>

        </form>
      </section>
    </PageShell>
  )
}
