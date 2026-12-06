import api from "./api"

/* Endpoint trainer: kelas & jadwal dikelola trainer sendiri (bukan admin). */
export const trainerService = {
  jadwal: () => api.get("/trainer/schedule"),
  ubahStatusBooking: (id, status_booking) => api.patch(`/trainer/bookings/${id}`, { status_booking }),

  buatKelas: (d) => api.post("/trainer/classes", d),
  ubahKelas: (id, d) => api.put(`/trainer/classes/${id}`, d),
  hapusKelas: (id) => api.delete(`/trainer/classes/${id}`),

  buatSesi: (d) => api.post("/trainer/sessions", { ...d, class_id: Number(d.class_id), kuota: Number(d.kuota) }),
  ubahSesi: (id, d) => api.put(`/trainer/sessions/${id}`, { ...d, kuota: Number(d.kuota) }),
  hapusSesi: (id) => api.delete(`/trainer/sessions/${id}`),
}
