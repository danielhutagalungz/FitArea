import api from "./api"

/* Ganti password. Admin: langsung berubah. Member & trainer: dibuat permintaan yang harus disetujui admin. */
export const authService = {
  lupaPassword: (d) => api.post("/auth/forgot-password", d),
  gantiPassword: (password_lama, password_baru) => api.post("/auth/change-password", { password_lama, password_baru }),
  permintaanSaya: () => api.get("/auth/password-requests"),
  batalkanPermintaan: (id) => api.delete(`/auth/password-requests/${id}`),
}
