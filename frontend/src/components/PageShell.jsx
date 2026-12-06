import Navbar from "./Navbar"
import Footer from "./Footer"

/* Kerangka halaman non-beranda: foto gym3hade sebagai latar, navbar, footer. */
export default function PageShell({ children }) {
  return (
    <>
      <Navbar />
      <main className="shell">
        <div className="shell-bg" role="presentation"></div>
        <div className="shell-inner">{children}</div>
      </main>
      <Footer />
    </>
  )
}
