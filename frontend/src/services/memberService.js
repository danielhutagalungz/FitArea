import api from "./api"

/* Semua endpoint area member dikumpulkan di sini supaya halaman tidak menulis URL sendiri. */
export const memberService = {
  dashboard: () => api.get("/member/dashboard"),
  // Beli paket -> membuat tagihan (belum lunas). Pembayaran dilakukan lewat Midtrans (services/pembayaran.js)
  pesanPaket: (plan_id) => api.post("/member/memberships", { plan_id }),
  buatSnapToken: (payment_id) => api.post("/member/payments/snap-token", { payment_id }),
  sinkron: (payment_id) => api.post("/member/payments/sync", { payment_id }),
  checkin: () => api.post("/member/attendance/checkin"),
  checkout: () => api.post("/member/attendance/checkout"),
  booking: (session_id) => api.post("/member/bookings", { session_id }),
  batalBooking: (id) => api.patch(`/member/bookings/${id}/cancel`),
  kirimUlasan: ({ class_id, rating, komentar }) => api.post("/member/reviews", { class_id, rating: Number(rating), komentar }),
}
