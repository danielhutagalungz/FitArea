import { useEffect, useState } from "react"
import { Link, useNavigate } from "../router/Router"
import { useAuth, pesanError } from "../auth/AuthContext"
import { usePublik } from "../services/publik"
import { memberService } from "../services/memberService"
import { bayarTagihan } from "../services/pembayaran"
import { useNotif } from "./Notifikasi"
import { FITUR } from "../fitur"
import { rupiah, labelDurasi, tanggal, sisaHari, hariIniStr } from "../util"

/* Bagian paket.
   - Pengunjung: "Mulai latihan bersama FitArea"; "Pilih paket" membuka /daftar dengan paket terisi.
   - Member: "Upgrade paket"; tombol membuat tagihan lalu membuka pembayaran Midtrans.
     Bila sudah punya paket aktif, paket yang sedang dijalani ditampilkan di atas daftar paket.
   - Admin/trainer: hanya melihat daftar paket. */
export default function Membership() {
  const { user } = useAuth()
  const notif = useNotif()
  const { data: { plans }, loading, error } = usePublik()
  const navigate = useNavigate()
  const [pesan, setPesan] = useState({ text: "", type: "" })
  const [proses, setProses] = useState(null) // id paket yang sedang dipesan
  const [aktif, setAktif] = useState(null)       // paket yang sedang dijalani
  const [lanjutan, setLanjutan] = useState(null) // paket perpanjangan yang menyusul
  const [menunggu, setMenunggu] = useState(null) // tagihan yang belum dibayar

  const member = user?.role === "member"

  // Paket member diambil dari dashboard (aturan sama dengan dashboard member)
  useEffect(() => {
    if (!member) return
    let batal = false
    memberService.dashboard()
      .then((res) => {
        if (batal) return
        const daftar = res.data?.memberships || []
        const hariIni = hariIniStr()
        const berjalan = daftar
          .filter((x) => x.status_membership === "aktif" && x.tanggal_berakhir >= hariIni)
          .sort((a, b) => a.tanggal_mulai.localeCompare(b.tanggal_mulai))
        setAktif(berjalan[0] || null)
        setLanjutan(berjalan[1] || null)
        setMenunggu(daftar.find((x) => x.status_membership === "pending" && x.payments?.[0]?.status_bayar === "unpaid") || null)
      })
      .catch(() => {}) // gagal memuat: tampil seperti member tanpa paket
    return () => { batal = true }
  }, [member])

  // Buat tagihan -> popup Midtrans -> kembali ke dashboard member
  async function upgrade(plan) {
    setPesan({ text: "", type: "" })
    setProses(plan.id)
    try {
      const tagihan = await memberService.pesanPaket(plan.id)
      const hasil = await bayarTagihan(tagihan.data.payment.id)
      if (hasil.lunas) notif?.(hasil.pesan, { judul: "Pembayaran berhasil" })
      navigate("/member")
    } catch (err) {
      setPesan({ text: pesanError(err, err.message || "Pemesanan paket gagal."), type: "error" })
      setProses(null)
    }
  }

  return (
    <section className="membership" id="membership">
      <div className="membership-box" id="join">
        <h2>{member ? "Upgrade paket" : user ? "Paket membership" : "Mulai latihan bersama FitArea"}</h2>
        <p className="sub">
          {user
            ? member
              ? aktif
                ? "Pilih paket lain untuk upgrade, atau perpanjang paketmu. Membership baru aktif setelah pembayaran lunas."
                : "Pilih paket baru. Tagihan dibuat otomatis dan membership aktif setelah pembayaran lunas."
              : "Daftar paket membership FitArea. Pemesanan paket hanya tersedia untuk akun member."
            : "Pilih paket, isi formulir, dan membership aktif setelah pembayaran lunas."}
        </p>

        {member && aktif && (
          <div className="paket-saat-ini">
            <span className="badge ok">Paket kamu saat ini</span>
            <h3>{aktif.membership_plans?.nama_paket}</h3>
            <p>{tanggal(aktif.tanggal_mulai)} – {tanggal(aktif.tanggal_berakhir)} · <strong>{Math.max(0, sisaHari(aktif.tanggal_berakhir))}</strong> hari tersisa</p>
            {lanjutan && <p>Perpanjangan: {lanjutan.membership_plans?.nama_paket}, mulai {tanggal(lanjutan.tanggal_mulai)}</p>}
          </div>
        )}
        {member && menunggu && (
          <p className="join-msg error" role="status">
            Paket {menunggu.membership_plans?.nama_paket} menunggu pembayaran. <Link to="/member">Selesaikan di dashboard</Link>
          </p>
        )}
        {pesan.text && <p className={"join-msg " + pesan.type} role="alert">{pesan.text}</p>}

        {plans.length === 0 && (
          <p className="kosong">{loading ? "Memuat paket..." : error ? "Paket belum dapat dimuat. Pastikan server berjalan." : "Belum ada paket tersedia."}</p>
        )}

        <div className="membership-grid">
          {plans.map((p) => {
            const saatIni = member && aktif && String(aktif.plan_id) === String(p.id)
            const populer = !saatIni && p.kategori_paket === "bulanan"
            return (
              <article key={p.id} className={"paket-card" + (populer || saatIni ? " populer" : "")}>
                {saatIni && <span className="paket-badge">Paket saat ini</span>}
                {populer && <span className="paket-badge">Paling populer</span>}
                <h3>{p.nama_paket}</h3>
                <p className="paket-harga">{rupiah(p.harga)} <span>/ {labelDurasi(p.durasi_hari)}</span></p>
                <ul>{(FITUR[p.kategori_paket] || []).map((f) => <li key={f}>{f}</li>)}</ul>
                {!user && <Link to={`/daftar?paket=${encodeURIComponent(p.id)}`} className="btn-paket">Pilih paket</Link>}
                {member && (
                  <button type="button" className="btn-paket" disabled={proses !== null} onClick={() => upgrade(p)}>
                    {proses === p.id ? "Memproses..." : saatIni ? "Perpanjang paket ini" : "Upgrade ke paket ini"}
                  </button>
                )}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
