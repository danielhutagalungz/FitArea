import { memberService } from "./memberService"

/* Pembayaran lewat Midtrans Snap (popup). Alur:
   1) minta snap token ke backend  2) tampilkan popup  3) sinkronkan status ke backend
   (sinkron berguna saat webhook belum bisa menjangkau server, mis. di localhost). */
let snapMemuat = null

function muatSnap(url, clientKey) {
  if (window.snap) return Promise.resolve()
  if (snapMemuat) return snapMemuat
  snapMemuat = new Promise((resolve, reject) => {
    const s = document.createElement("script")
    s.src = url
    s.setAttribute("data-client-key", clientKey)
    s.onload = () => resolve()
    s.onerror = () => { snapMemuat = null; reject(new Error("Halaman pembayaran Midtrans gagal dimuat. Periksa koneksi internet.")) }
    document.head.appendChild(s)
  })
  return snapMemuat
}

// Menampilkan popup; selesai (resolve) saat popup ditutup atau pembayaran selesai/gagal
function tampilkanPopup(token) {
  return new Promise((resolve) => {
    window.snap.pay(token, {
      onSuccess: () => resolve("sukses"),
      onPending: () => resolve("pending"),
      onError: () => resolve("error"),
      onClose: () => resolve("tutup"),
    })
  })
}

/* Mengembalikan { lunas: boolean, pesan: string } */
export async function bayarTagihan(paymentId) {
  const tk = (await memberService.buatSnapToken(paymentId)).data
  await muatSnap(tk.snap_js_url, tk.client_key)
  await tampilkanPopup(tk.token)
  const sync = (await memberService.sinkron(paymentId)).data
  return { lunas: sync.payment?.status_bayar === "paid", pesan: sync.message }
}
