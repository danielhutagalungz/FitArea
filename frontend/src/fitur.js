/* Daftar keunggulan per kategori_paket (teks pemasaran, bukan bagian dari tabel database) */
export const FITUR = {
  harian: ["Akses gym 1 hari penuh", "Locker harian", "Booking kelas grup"],
  bulanan: ["Akses gym 05.00–23.00", "Locker & shower", "Booking kelas grup"],
  tahunan: ["Semua fasilitas Bulanan", "Hemat sekitar 27%", "Prioritas booking kelas"],
  dengan_trainer: ["Semua fasilitas Bulanan", "Sesi bersama personal trainer", "Program latihan kustom"],
}
export const LABEL_KATEGORI = { harian: "Harian", bulanan: "Bulanan", tahunan: "Tahunan", dengan_trainer: "Dengan trainer" }

// ID login: 4-20 karakter huruf/angka/underscore (sama dengan aturan di backend)
export const ID_REGEX = /^[A-Za-z0-9_]{4,20}$/
