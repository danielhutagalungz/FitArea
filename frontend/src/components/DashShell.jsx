import Navbar from "./Navbar"

/* Kerangka dashboard (admin / trainer / member) */
export default function DashShell({ peran, judul, sub, children }) {
  return (
    <>
      <Navbar />
      <main className="dash">
        <div className="dash-wrap">
          <header className="dash-head">
            <span className="dash-peran">{peran}</span>
            <h1>{judul}</h1>
            {sub && <p>{sub}</p>}
          </header>
          {children}
        </div>
      </main>
    </>
  )
}
