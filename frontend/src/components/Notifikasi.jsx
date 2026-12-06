import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { CheckCircle2, AlertCircle, X } from "lucide-react"

/* Notifikasi (toast) global di pojok kanan atas. Tetap tampil walau halaman berpindah,
   mis. setelah pembayaran paket berhasil lalu diarahkan ke dashboard.
   Pakai: const notif = useNotif();  notif("Pembayaran berhasil", { judul: "Pembayaran" }) */
const Ctx = createContext(() => {})

// eslint-disable-next-line react-refresh/only-export-components
export const useNotif = () => useContext(Ctx)

export function NotifProvider({ children }) {
  const [item, setItem] = useState(null)
  const timer = useRef(null)

  const tampil = useCallback((teks, { judul, jenis = "ok" } = {}) => {
    clearTimeout(timer.current)
    setItem({ teks, judul, jenis, id: Date.now() })
    timer.current = setTimeout(() => setItem(null), 8000)
  }, [])

  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <Ctx.Provider value={tampil}>
      {children}
      {item && (
        <div key={item.id} className={"toast " + item.jenis} role={item.jenis === "ok" ? "status" : "alert"} aria-live="polite">
          {item.jenis === "ok" ? <CheckCircle2 size={22} aria-hidden="true" /> : <AlertCircle size={22} aria-hidden="true" />}
          <div>
            {item.judul && <strong>{item.judul}</strong>}
            <p>{item.teks}</p>
          </div>
          <button type="button" className="toast-tutup" onClick={() => setItem(null)} aria-label="Tutup notifikasi"><X size={16} aria-hidden="true" /></button>
        </div>
      )}
    </Ctx.Provider>
  )
}
