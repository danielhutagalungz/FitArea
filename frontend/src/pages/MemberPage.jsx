import { useEffect, useState } from "react"
import { useAuth, pesanError } from "../auth/AuthContext"
import { usePublik, usePublikMuat } from "../services/publik"
import DashShell from "../components/DashShell"
import GantiPassword from "../components/GantiPassword"
import { useNotif } from "../components/Notifikasi"
import { memberService as ms } from "../services/memberService"
import { bayarTagihan } from "../services/pembayaran"
import { rupiah, tanggal, sisaHari, labelDurasi, hariIniStr, jamSingkat, namaHari } from "../util"

/* Dashboard member. Member WAJIB punya paket aktif untuk check-in, booking kelas, dan memberi ulasan.
   Pembayaran lewat Midtrans Snap; saat berhasil ditampilkan notifikasi. */
export default function MemberPage() {
  const { user } = useAuth()
  const notif = useNotif()
  const { muatUlang } = usePublikMuat()
  const { data: { plans, sessions } } = usePublik()
  const [data, setData] = useState({ memberships: [], bookings: [], attendances: [], classes: [] })
  const [memuat, setMemuat] = useState(true)
  const [info, setInfo] = useState({ text: "", type: "" })
  const [versi, setVersi] = useState(0) // naik = muat ulang dari server
  const [ulasan, setUlasan] = useState({ class_id: "", rating: 5, komentar: "" })
  const [pilih, setPilih] = useState("") // id paket yang dipilih untuk dibeli
  const [membayar, setMembayar] = useState(false)

  useEffect(() => {
    let batal = false
    ms.dashboard()
      .then((res) => {
        if (!batal) setData({ memberships: res.data.memberships || [], bookings: res.data.bookings || [], attendances: res.data.attendances || [], classes: res.data.classes || [] })
      })
      .catch((err) => { if (!batal) setInfo({ text: pesanError(err, "Data dashboard gagal dimuat."), type: "error" }) })
      .finally(() => { if (!batal) setMemuat(false) })
    return () => { batal = true }
  }, [versi])

  // Jalankan aksi ke backend, tampilkan pesannya, lalu muat ulang data. Mengembalikan true bila berhasil.
  async function aksi(request, cadangan, { notifikasi, judul } = {}) {
    try {
      const res = await request()
      if (notifikasi) { notif(res.data?.message || "Berhasil.", { judul }); setInfo({ text: "", type: "" }) }
      else setInfo({ text: res.data?.message || "Berhasil.", type: "success" })
      setVersi((x) => x + 1)
      return true
    } catch (err) {
      setInfo({ text: pesanError(err, cadangan), type: "error" })
      return false
    }
  }

  // Buat tagihan (bila belum ada) lalu buka popup pembayaran Midtrans
  async function bayarPaket() {
    setMembayar(true)
    try {
      const tagihan = await ms.pesanPaket(pilih)
      await prosesBayar(tagihan.data.payment.id)
      setPilih("")
    } catch (err) {
      setInfo({ text: pesanError(err, "Pembayaran gagal diproses."), type: "error" })
    }
    setMembayar(false)
  }

  // Popup Midtrans -> sinkron status -> notifikasi
  async function prosesBayar(paymentId) {
    try {
      const hasil = await bayarTagihan(paymentId)
      if (hasil.lunas) { notif(hasil.pesan, { judul: "Pembayaran berhasil" }); setInfo({ text: "", type: "" }); muatUlang() }
      else setInfo({ text: "Pembayaran belum selesai. Kamu bisa melanjutkannya kapan saja dari tombol Lanjutkan pembayaran.", type: "error" })
    } catch (err) {
      setInfo({ text: pesanError(err, err.message || "Pembayaran gagal diproses."), type: "error" })
    }
    setVersi((x) => x + 1)
  }

  const hariIni = hariIniStr()
  // Paket yang masih berlaku (sama dengan aturan backend), urut dari yang mulai paling awal
  const aktifList = data.memberships
    .filter((x) => x.status_membership === "aktif" && x.tanggal_berakhir >= hariIni)
    .sort((a, b) => a.tanggal_mulai.localeCompare(b.tanggal_mulai))
  const punyaPaket = aktifList.length > 0
  const m = aktifList[0] || data.memberships[0]
  const lanjutan = aktifList[1] // paket perpanjangan yang menyusul
  const statusEfektif = m && m.status_membership === "aktif" && m.tanggal_berakhir < hariIni ? "kedaluwarsa" : m?.status_membership
  // Tagihan yang belum dibayar (membership 'pending')
  const tertunda = data.memberships.filter((x) => x.status_membership === "pending" && x.payments?.[0]?.status_bayar === "unpaid")
  const sisa = m ? Math.max(0, sisaHari(m.tanggal_berakhir)) : 0
  const total = m ? Math.max(1, sisaHari(m.tanggal_berakhir) - sisaHari(m.tanggal_mulai)) : 1
  const persen = m ? Math.min(100, Math.max(0, Math.round(((total - sisa) / total) * 100))) : 0
  const masuk = data.attendances.find((a) => !a.waktu_checkout)
  const dipesan = new Set(data.bookings.filter((b) => b.status_booking === "dipesan").map((b) => b.session_id))
  const paketDipilih = plans.find((p) => String(p.id) === String(pilih))
  const sesiMendatang = sessions.filter((s) => s.tanggal >= hariIni)

  return (
    <DashShell peran="Member" judul={`Halo, ${user.nama}`} sub="Paket membership, check-in, dan booking kelas kamu.">
      {info.text && <p className={"join-msg " + info.type} role="status">{info.text}</p>}

      {!memuat && !punyaPaket && (
        <div className="banner-wajib" role="alert">
          <strong>{data.memberships.length ? "Paketmu sudah tidak aktif." : "Kamu belum punya paket."}</strong>
          <span>Beli paket membership dulu untuk check-in, booking kelas, dan memberi ulasan.</span>
        </div>
      )}

      <div className="dash-cols">
        <section className="panel kartu-member">
          {memuat ? (
            <p className="kosong">Memuat data membership...</p>
          ) : !m ? (
            <>
              <h2>Belum ada membership</h2>
              <p className="kosong">Pilih salah satu paket di bawah untuk mulai berlatih.</p>
            </>
          ) : (
            <>
              <span className={"badge " + (punyaPaket ? "ok" : "warn")}>{punyaPaket ? "Aktif" : statusEfektif}</span>
              <h2>Paket {m.membership_plans?.nama_paket}</h2>
              <p className="kartu-tgl">{tanggal(m.tanggal_mulai)} – {tanggal(m.tanggal_berakhir)}</p>
              <div className="progress" role="progressbar" aria-valuenow={persen} aria-valuemin="0" aria-valuemax="100" aria-label="Masa berlaku terpakai">
                <span style={{ width: persen + "%" }}></span>
              </div>
              <p className="kartu-sisa"><strong>{sisa}</strong> hari tersisa · status <strong>{statusEfektif}</strong></p>
              {lanjutan && <p className="kartu-tgl">Perpanjangan: {lanjutan.membership_plans?.nama_paket}, mulai {tanggal(lanjutan.tanggal_mulai)}</p>}
              {punyaPaket && (masuk
                ? <button className="btn-sm" onClick={() => aksi(() => ms.checkout(), "Check-out gagal.")}>Check-out</button>
                : <button className="btn-sm" onClick={() => aksi(() => ms.checkin(), "Check-in gagal.")}>Check-in sekarang</button>
              )}
            </>
          )}
        </section>

        <section className="panel">
          <h2>Kelas saya ({data.bookings.filter((b) => b.status_booking === "dipesan").length})</h2>
          {data.bookings.length === 0 && <p className="kosong">Belum ada kelas yang dibooking.</p>}
          <ul className="list">
            {data.bookings.map((b) => (
              <li key={b.id}>
                <span>{b.class_sessions?.classes?.nama_kelas}<small>{b.class_sessions?.tanggal && `${namaHari(b.class_sessions.tanggal)}, ${tanggal(b.class_sessions.tanggal)}`} · {jamSingkat(b.class_sessions?.jam_mulai)} · {b.status_booking}</small></span>
                {b.status_booking === "dipesan" && (
                  <button className="btn-sm ghost" onClick={() => aksi(() => ms.batalBooking(b.id), "Pembatalan gagal.")}>Batalkan</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {tertunda.length > 0 && (
        <section className="panel panel-sorot" id="tagihan">
          <h2>Menunggu pembayaran</h2>
          <ul className="list">
            {tertunda.map((t) => (
              <li key={t.id}>
                <span>{t.membership_plans?.nama_paket}<small>{rupiah(t.payments[0].nominal)} · belum dibayar</small></span>
                <button className="btn-sm" disabled={membayar} onClick={async () => { setMembayar(true); await prosesBayar(t.payments[0].id); setMembayar(false) }}>
                  Lanjutkan pembayaran
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={"panel" + (!punyaPaket && !memuat ? " panel-sorot" : "")} id="beli-paket">
        <h2>{punyaPaket ? "Perpanjang paket" : "Beli paket"}</h2>
        {plans.length === 0 && <p className="kosong">Belum ada paket tersedia.</p>}
        <div className="pilih-paket">
          {plans.map((p) => (
            <button key={p.id} type="button" className={"opsi-paket" + (String(pilih) === String(p.id) ? " dipilih" : "")}
              aria-pressed={String(pilih) === String(p.id)} onClick={() => setPilih(String(p.id))}>
              <strong>{p.nama_paket}</strong>
              <span>{labelDurasi(p.durasi_hari)}</span>
              <em>{rupiah(p.harga)}</em>
            </button>
          ))}
        </div>

        {paketDipilih && (
          <div className="checkout">
            <p className="kosong">Pembayaran lewat Midtrans: transfer bank, e-wallet, QRIS, dan lainnya.</p>
            <button className="btn-sm" disabled={membayar} onClick={bayarPaket}>
              {membayar ? "Memproses..." : `Bayar ${rupiah(paketDipilih.harga)}`}
            </button>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Booking kelas</h2>
        {!punyaPaket && !memuat ? (
          <p className="terkunci">Terkunci. Beli paket terlebih dahulu untuk booking kelas.</p>
        ) : (
          <>
            {sesiMendatang.length === 0 && <p className="kosong">Belum ada sesi kelas terjadwal.</p>}
            <ul className="list list-scroll">
              {sesiMendatang.map((s) => (
                <li key={s.id}>
                  <span>{s.classes?.nama_kelas}<small>{namaHari(s.tanggal)}, {tanggal(s.tanggal)} · {jamSingkat(s.jam_mulai)} - {jamSingkat(s.jam_selesai)} · {s.classes?.trainers?.users?.nama || "-"}</small></span>
                  <button className="btn-sm" disabled={dipesan.has(s.id)} onClick={() => aksi(() => ms.booking(s.id), "Booking gagal.")}>
                    {dipesan.has(s.id) ? "Sudah dibooking" : "Booking"}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="panel">
        <h2>Beri ulasan kelas</h2>
        {!punyaPaket && !memuat ? (
          <p className="terkunci">Terkunci. Ulasan hanya untuk member dengan paket aktif.</p>
        ) : (
          <form className="dash-form" onSubmit={async (e) => {
            e.preventDefault()
            const ok = await aksi(() => ms.kirimUlasan(ulasan), "Gagal mengirim ulasan.")
            if (ok) setUlasan({ class_id: "", rating: 5, komentar: "" })
          }}>
            <label>Kelas
              <select required value={ulasan.class_id} onChange={(e) => setUlasan({ ...ulasan, class_id: e.target.value })}>
                <option value="">Pilih kelas</option>
                {data.classes.map((c) => <option key={c.id} value={c.id}>{c.nama_kelas}</option>)}
              </select>
            </label>
            <label>Rating
              <select value={ulasan.rating} onChange={(e) => setUlasan({ ...ulasan, rating: Number(e.target.value) })}>
                {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} bintang</option>)}
              </select>
            </label>
            <label>Komentar
              <textarea required rows="2" placeholder="Tulis pengalaman latihanmu..." value={ulasan.komentar} onChange={(e) => setUlasan({ ...ulasan, komentar: e.target.value })} />
            </label>
            <button type="submit" className="btn-sm">Kirim ulasan</button>
          </form>
        )}
      </section>

      <GantiPassword role="member" />
    </DashShell>
  )
}
