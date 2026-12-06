import { useEffect } from "react"
import { RouterProvider, useLocation, cocok, Redirect } from "./router/Router"
import { AuthProvider, useAuth } from "./auth/AuthContext"
import ErrorBoundary from "./ErrorBoundary"
import { NotifProvider } from "./components/Notifikasi"
import Navbar from "./components/Navbar"
import Hero from "./components/Hero"
import Tentang from "./components/Tentang"
import Program from "./components/Program"
import Trainer from "./components/Trainer"
import Jadwal from "./components/Jadwal"
import Membership from "./components/Membership"
import Bmi from "./components/Bmi"
import Faq from "./components/Faq"
import Kontak from "./components/Kontak"
import Footer from "./components/Footer"
import DaftarPage from "./pages/DaftarPage"
import LupaPasswordPage from "./pages/LupaPasswordPage"
import LoginPage from "./pages/LoginPage"
import AdminPage from "./pages/AdminPage"
import TrainerPage from "./pages/TrainerPage"
import MemberPage from "./pages/MemberPage"
import BagianPage from "./pages/BagianPage"
import ErrorPage from "./pages/ErrorPage"
import { landingFor } from "./auth/roles"

function Beranda() {
  const { hash } = useLocation()
  // Scroll ke section saat datang dari halaman lain lewat "/#membership", dll.
  useEffect(() => {
    if (!hash) return
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 0)
    return () => clearTimeout(t)
  }, [hash])

  return (
    <>
      <Navbar />
      <Hero />
      <Tentang />
      <Program />
      <Trainer />
      <Jadwal />
      <Membership />
      <Bmi />
      <Faq />
      <Kontak />
      <Footer />
    </>
  )
}

/* Guard: belum login -> /login (membawa ?next=), peran tidak cocok -> 403 */
function Terproteksi({ role, children }) {
  const { user, loading } = useAuth()
  const { path } = useLocation()
  if (loading) return null // sesi sedang dipulihkan dari token
  if (!user) return <Redirect to={"/login?next=" + encodeURIComponent(path)} />
  if (user.role !== role) return <ErrorPage code={403} pesan="Akunmu tidak punya izin untuk membuka halaman ini." />
  return children
}

/* Upgrade paket hanya untuk member; admin/trainer dikembalikan ke dashboard-nya */
function UpgradePaket() {
  const { user, loading } = useAuth()
  if (loading) return null
  if (user && user.role !== "member") return <Redirect to={landingFor(user)} />
  return <BagianPage bagian="membership" />
}

function Routes() {
  const { path } = useLocation()
  const p = path.length > 1 ? path.replace(/\/+$/, "") : path

  if (p === "/") return <Beranda />
  if (p === "/daftar") return <DaftarPage />
  if (p === "/lupa-password") return <LupaPasswordPage />
  if (p === "/login") return <LoginPage />
  if (p === "/admin") return <Terproteksi role="admin"><AdminPage /></Terproteksi>
  if (p === "/trainer") return <Terproteksi role="trainer"><TrainerPage /></Terproteksi>
  if (p === "/member") return <Terproteksi role="member"><MemberPage /></Terproteksi>

  // Bagian beranda sebagai halaman sendiri (menu navbar setelah login)
  if (p === "/pelatih") return <BagianPage bagian="trainer" />
  if (p === "/jadwal") return <BagianPage bagian="jadwal" />
  if (p === "/kontak") return <BagianPage bagian="kontak" />
  if (p === "/upgrade-paket") return <UpgradePaket />

  let m
  // Tautan lama: "pilih paket" langsung ke pendaftaran dengan paket terisi
  if ((m = cocok("/paket/:id", p))) return <Redirect to={`/daftar?paket=${encodeURIComponent(m.id)}`} />
  if (p === "/paket") return <Redirect to="/#membership" />
  // Pratinjau halaman error: /error/500, /error/505, dst.
  if ((m = cocok("/error/:code", p))) return <ErrorPage code={Number(m.code)} />

  return <ErrorPage code={404} />
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NotifProvider>
          <RouterProvider>
            <Routes />
          </RouterProvider>
        </NotifProvider>
      </AuthProvider>
    </ErrorBoundary>
  )
}
