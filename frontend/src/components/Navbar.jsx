import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "../router/Router"
import { useAuth } from "../auth/AuthContext"
import { DASHBOARD } from "../auth/roles"
import { LogIn, UserPlus, LogOut } from "lucide-react"

// Pengunjung: semua bagian beranda
const LINK_TAMU = [
  ["hero", "Beranda"], ["tentang", "Tentang"], ["program", "Program"], ["trainer", "Trainer"], ["jadwal", "Jadwal"],
  ["membership", "Membership"], ["bmi", "BMI"], ["faq", "FAQ"], ["kontak", "Kontak"],
]
// Sudah login: tiap menu membuka halaman sendiri (komponen sama dengan beranda).
// Format: [path, label, peran yang boleh melihat (kosong = semua)]. Admin & trainer tidak melihat "Upgrade Paket".
// "/pelatih" dipakai karena "/trainer" sudah menjadi dashboard trainer.
const LINK_USER = [
  ["/pelatih", "Trainer"], ["/jadwal", "Jadwal"], ["/upgrade-paket", "Upgrade Paket", ["member"]], ["/kontak", "Kontak"],
]

export default function Navbar() {
  const { path } = useLocation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const home = path === "/"
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState("")
  const linkUser = LINK_USER.filter(([, , peran]) => !peran || (user && peran.includes(user.role)))

  // Navbar solid saat di-scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener("scroll", onScroll)
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  // Tandai link aktif sesuai section yang terlihat (hanya di beranda)
  useEffect(() => {
    if (!home || user) return
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-40% 0px -55% 0px" }
    )
    LINK_TAMU.forEach(([id]) => {
      const el = document.getElementById(id)
      if (el) obs.observe(el)
    })
    return () => obs.disconnect()
  }, [home, user])

  const tutup = () => setOpen(false)
  const keluar = () => { tutup(); navigate("/"); logout() }

  return (
    <nav className={"nav" + (scrolled || !home ? " scrolled" : "")} id="navbar" aria-label="Navigasi utama">
      <div className="nav-container">
        <Link to="/" className="nav-logo" onClick={tutup}>Fit<span>Area</span></Link>
        <button
          className={"nav-toggle" + (open ? " open" : "")}
          id="navToggle"
          aria-label="Buka menu"
          aria-expanded={open}
          aria-controls="navMenu"
          onClick={() => setOpen((o) => !o)}
        >
          <span></span><span></span><span></span>
        </button>
        <ul className={"nav-menu" + (open ? " open" : "")} id="navMenu">
          {user && (
            <li>
              <Link to={DASHBOARD[user.role]} className={path === DASHBOARD[user.role] ? "active" : undefined} onClick={tutup}>Dashboard</Link>
            </li>
          )}
          {user
            ? linkUser.map(([to, label]) => (
                <li key={to}>
                  <Link to={to} className={path === to ? "active" : undefined} onClick={tutup}>{label}</Link>
                </li>
              ))
            : LINK_TAMU.map(([id, label]) => (
                <li key={id}>
                  <Link to={"/#" + id} className={home && active === id ? "active" : undefined} onClick={tutup}>{label}</Link>
                </li>
              ))}
          {user && (
            <li className="nav-auth-item">
              <div className="nav-auth">
                <button type="button" className="nav-auth-btn solid" onClick={keluar}>
                  <LogOut size={16} aria-hidden="true" />
                  Keluar
                </button>
              </div>
            </li>
          )}
          {!user && (
            <li className="nav-auth-item">
              <div className="nav-auth">
                <Link to="/login" className={"nav-auth-btn" + (path === "/login" ? " active" : "")} onClick={tutup}>
                  <LogIn size={16} aria-hidden="true" />
                  Login
                </Link>
                <Link to="/daftar" className={"nav-auth-btn solid" + (path === "/daftar" ? " active" : "")} onClick={tutup}>
                  <UserPlus size={16} aria-hidden="true" />
                  Register
                </Link>
              </div>
            </li>
          )}
        </ul>
      </div>
    </nav>
  )
}
