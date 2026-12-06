import api from "./api"

/* Endpoint admin (semua butuh token dengan role admin).
   Kelas & jadwal TIDAK diatur admin lagi: itu tugas trainer (lihat trainerService). */
export const adminService = {
  laporan: () => api.get("/admin/reports"),
  pengguna: () => api.get("/admin/users"),
  kelas: () => api.get("/admin/classes"), // hanya lihat
  paket: () => api.get("/public/overview"), // daftar paket (data publik)
  pembayaran: () => api.get("/admin/payments"),
  ubahPembayaran: (id, status_bayar) => api.patch(`/admin/payments/${id}`, { status_bayar }),

  tambahPaket: (d) => api.post("/admin/plans", { ...d, harga: Number(d.harga), durasi_hari: Number(d.durasi_hari) }),
  ubahPaket: (id, d) => api.put(`/admin/plans/${id}`, d),
  hapusPaket: (id) => api.delete(`/admin/plans/${id}`),

  buatTrainer: (d) => api.post("/admin/trainers", { ...d, tarif_sesi: Number(d.tarif_sesi || 0) }),

  permintaanPassword: () => api.get("/admin/password-requests"),
  putusPermintaanPassword: (id, keputusan, catatan) => api.patch(`/admin/password-requests/${id}`, { keputusan, catatan }),
}
