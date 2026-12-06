import { createContext, useContext, useEffect, useState } from "react"
import api from "../services/api"

/* Sesi memakai JWT dari backend, disimpan di localStorage ("gym_token", sama dengan Fitarea2).
   services/api.js menyertakannya otomatis di setiap request. */
const TOKEN_KEY = "gym_token"
const Ctx = createContext(null)

// eslint-disable-next-line react-refresh/only-export-components
export const pesanError = (err, cadangan) =>
  err.response?.data?.message || (err.request ? "Server tidak dapat dihubungi. Pastikan backend sudah berjalan." : cadangan)

const simpan = (t) => { try { localStorage.setItem(TOKEN_KEY, t) } catch { /* mode privat */ } }
const hapus = () => { try { localStorage.removeItem(TOKEN_KEY) } catch { /* mode privat */ } }

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => {
    try { return !!localStorage.getItem(TOKEN_KEY) } catch { return false }
  })

  // Pulihkan sesi dari token yang tersimpan
  useEffect(() => {
    if (!loading) return
    api.get("/auth/me")
      .then((res) => setUser(res.data))
      .catch(() => { hapus(); setUser(null) })
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function masukkan(request, cadangan) {
    try {
      const res = await request()
      simpan(res.data.token)
      setUser(res.data.user)
      return { ok: true, user: res.data.user }
    } catch (err) {
      return { ok: false, message: pesanError(err, cadangan) }
    }
  }

  // POST /auth/login  (login memakai ID, bukan email; huruf besar/kecil tidak dibedakan)
  const login = (loginId, password) =>
    masukkan(() => api.post("/auth/login", { login_id: loginId.trim(), password }), "ID atau kata sandi salah.")

  // POST /auth/register  (data: { nama, login_id, password, no_hp, alamat })
  const register = (data) =>
    masukkan(() => api.post("/auth/register", { ...data, login_id: data.login_id.trim() }), "Pendaftaran gagal. Coba lagi.")

  function logout() { hapus(); setUser(null) }

  return <Ctx.Provider value={{ user, loading, login, register, logout }}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(Ctx)
