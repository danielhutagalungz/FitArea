const pad = (n) => String(n).padStart(2, "0")
const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]

export const rupiah = (n) => "Rp" + Number(n).toLocaleString("id-ID")

// Tanggal "YYYY-MM-DD" memakai zona waktu lokal (toISOString bisa bergeser sehari)
export const keStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const hariIniStr = () => keStr(new Date())
export const tambahHari = (s, n) => {
  const d = new Date(s + "T00:00")
  d.setDate(d.getDate() + n)
  return keStr(d)
}
export const namaHari = (s) => NAMA_HARI[new Date(s + "T00:00").getDay()]
export const tanggal = (s) =>
  new Date(s + "T00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
export const tanggalPendek = (s) =>
  new Date(s + "T00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short" })
export const waktu = (iso) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
export const jam = (iso) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
export const sisaHari = (s) => Math.ceil((new Date(s + "T00:00") - new Date()) / 86400000)

export const labelDurasi = (n) =>
  n === 1 ? "1 hari" : n % 365 === 0 ? `${n / 365} tahun` : n % 30 === 0 ? `${n / 30} bulan` : `${n} hari`

export const menitKeTeks = (m) => (m >= 60 ? `${Math.floor(m / 60)} j ${m % 60} m` : `${m} m`)

// Kolom TIME dari PostgreSQL berbentuk "06:00:00" -> "06:00"
export const jamSingkat = (t) => String(t || "").slice(0, 5)
