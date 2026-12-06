import { createContext, useContext, useEffect, useState, useCallback } from "react"

/* Router ringan berbasis History API (tanpa dependency).
   API sengaja dibuat mirip react-router: <Link>, useNavigate(), useRoute().
   Kalau nanti mau pindah ke react-router-dom, cukup ganti import. */

const RouterCtx = createContext(null)

const baca = () => ({ path: window.location.pathname, search: window.location.search, hash: window.location.hash })

export function RouterProvider({ children }) {
  const [loc, setLoc] = useState(baca)

  useEffect(() => {
    const onPop = () => setLoc(baca())
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  const navigate = useCallback((to, { replace = false } = {}) => {
    const url = new URL(to, window.location.origin)
    window.history[replace ? "replaceState" : "pushState"]({}, "", url.pathname + url.search + url.hash)
    setLoc(baca())
    if (!url.hash) window.scrollTo({ top: 0, behavior: "instant" })
    else setTimeout(() => document.getElementById(url.hash.slice(1))?.scrollIntoView(), 0) // hash sama dipencet lagi tetap scroll
  }, [])

  return <RouterCtx.Provider value={{ loc, navigate }}>{children}</RouterCtx.Provider>
}

export const useNavigate = () => useContext(RouterCtx).navigate
export const useLocation = () => useContext(RouterCtx).loc

export function Link({ to, onClick, children, ...rest }) {
  const navigate = useNavigate()
  const klik = (e) => {
    onClick?.(e)
    // biarkan ctrl/cmd-klik, tab baru, dan klik non-kiri bekerja normal
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(to)
  }
  return <a href={to} onClick={klik} {...rest}>{children}</a>
}

/* Cocokkan path dengan pola seperti "/paket/:id". Mengembalikan params atau null. */
export function cocok(pola, path) {
  const a = pola.split("/").filter(Boolean)
  const b = path.split("/").filter(Boolean)
  if (a.length !== b.length) return null
  const params = {}
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(":")) params[a[i].slice(1)] = decodeURIComponent(b[i])
    else if (a[i] !== b[i]) return null
  }
  return params
}

/* Pindah halaman otomatis (dipakai untuk redirect berbasis peran) */
export function Redirect({ to }) {
  const navigate = useNavigate()
  useEffect(() => { navigate(to, { replace: true }) }, [to, navigate])
  return null
}
