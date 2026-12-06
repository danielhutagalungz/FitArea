import { useEffect, useState } from "react"
import { useAuth, pesanError } from "../auth/AuthContext"
import { usePublikMuat } from "../services/publik"
import DashShell from "../components/DashShell"
import GantiPassword from "../components/GantiPassword"
import { Batang } from "../components/Charts"
import { adminService as adm } from "../services/adminService"
import { rupiah, tanggal, waktu, jamSingkat } from "../util"

const KATEGORI_PAKET = ["harian", "bulanan", "tahunan", "dengan_trainer"]
const KOSONG_REQ = []
const KOSONG = { reports: {}, payments: [], users: [], classes: [], plans: [], permintaan: KOSONG_REQ }
const F = { paket: { nama_paket: "", kategori_paket: "bulanan", harga: "", durasi_hari: "" },
  trainer: { nama: "", login_id: "", password: "", no_hp: "", spesialisasi: "", bio: "", tarif_sesi: "" } }

// Satu kolom isian: <Isi label="Nama" form={f} set={setF} k="nama" />
function Isi({ label, form, set, k, type = "text", opsi, ...rest }) {
  const props = { value: form[k], onChange: (e) => set({ ...form, [k]: e.target.value }), ...rest }
  return (
    <label>{label}
      {opsi
        ? <select required {...props}>{opsi}</select>
        : type === "textarea" ? <textarea rows="2" {...props} /> : <input type={type} {...props} />}
    </label>
  )
}

/* Dashboard admin. Semua endpoint ada di services/adminService.js */
export default function AdminPage() {
  const { user } = useAuth()
  const { muatUlang } = usePublikMuat()
  const [d, setD] = useState(KOSONG)
  const [memuat, setMemuat] = useState(true)
  const [info, setInfo] = useState({ text: "", type: "" })
  const [versi, setVersi] = useState(0)
  const [paket, setPaket] = useState(F.paket)
  const [trainer, setTrainer] = useState(F.trainer)
  const [catatan, setCatatan] = useState({}) // id permintaan password -> catatan admin
  const [harga, setHarga] = useState({}) // id paket -> harga baru yang sedang diketik

  useEffect(() => {
    let batal = false
    Promise.all([adm.laporan(), adm.pembayaran(), adm.pengguna(), adm.kelas(), adm.paket(), adm.permintaanPassword()])
      .then(([r, p, u, c, o, q]) => {
        if (!batal) setD({ reports: r.data || {}, payments: p.data || [], users: u.data || [], classes: c.data || [], plans: o.data?.plans || [], permintaan: q.data || [] })
      })
      .catch((err) => { if (!batal) setInfo({ text: pesanError(err, "Data admin gagal dimuat."), type: "error" }) })
      .finally(() => { if (!batal) setMemuat(false) })
    return () => { batal = true }
  }, [versi])

  async function jalankan(request, cadangan, sesudah) {
    try {
      const res = await request()
      setInfo({ text: res.data?.message || "Berhasil disimpan.", type: "success" })
      sesudah?.()
      muatUlang() // data publik (paket, trainer, jadwal) ikut disegarkan
      setVersi((x) => x + 1)
    } catch (err) {
      setInfo({ text: pesanError(err, cadangan), type: "error" })
    }
  }
  const kirim = (request, cadangan, reset) => (e) => { e.preventDefault(); jalankan(request, cadangan, reset) }

  const r = d.reports
  const menunggu = d.permintaan.filter((q) => q.status === "menunggu")
  const diproses = d.permintaan.filter((q) => q.status !== "menunggu").slice(0, 10)
  const omzet = [...(r.omzet_bulanan || [])].reverse() // backend mengirim terbaru dulu; grafik urut waktu naik

  return (
    <DashShell peran="Admin" judul={`Halo, ${user.nama}`} sub="Laporan, pembayaran, paket, trainer, dan persetujuan ganti password. Kelas & jadwal diatur oleh trainer.">
      {info.text && <p className={"join-msg " + info.type} role="status">{info.text}</p>}
      {memuat && <p className="kosong">Memuat data...</p>}

      <section className="panel" id="permintaan-password">
        <h2>Permintaan ganti password {menunggu.length > 0 && <span className="badge warn">{menunggu.length} menunggu</span>}</h2>
        {menunggu.length === 0 && <p className="kosong">Tidak ada permintaan yang menunggu.</p>}
        <ul className="list">
          {menunggu.map((q) => (
            <li key={q.id}>
              <span>{q.users?.nama}<small>ID {q.users?.login_id} · {q.users?.role} · diajukan {waktu(q.created_at)}{q.jenis === "lupa" ? " · LUPA PASSWORD (pastikan identitas pemilik akun)" : ""}</small></span>
              <span className="aksi-ganda">
                <input type="text" placeholder="Catatan (opsional)" aria-label={`Catatan untuk ${q.users?.nama}`} value={catatan[q.id] ?? ""}
                  onChange={(e) => setCatatan({ ...catatan, [q.id]: e.target.value })} />
                <button className="btn-sm" onClick={() => jalankan(() => adm.putusPermintaanPassword(q.id, "setuju", catatan[q.id]), "Gagal menyetujui permintaan.")}>Setujui</button>
                <button className="btn-sm ghost" onClick={() => jalankan(() => adm.putusPermintaanPassword(q.id, "tolak", catatan[q.id]), "Gagal menolak permintaan.")}>Tolak</button>
              </span>
            </li>
          ))}
        </ul>
        {diproses.length > 0 && (
          <details className="riwayat">
            <summary>Riwayat terakhir ({diproses.length})</summary>
            <ul className="list">
              {diproses.map((q) => (
                <li key={q.id}>
                  <span>{q.users?.nama}<small>ID {q.users?.login_id} · {q.diproses_at ? waktu(q.diproses_at) : waktu(q.created_at)}{q.catatan_admin ? ` · ${q.catatan_admin}` : ""}</small></span>
                  <span className={"badge " + (q.status === "disetujui" ? "ok" : "off")}>{q.status}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <div className="dash-cols">
        <section className="panel">
          <h2>Omzet</h2>
          <p>Minggu ini: <strong>{rupiah(r.perbandingan_omzet_mingguan?.minggu_ini || 0)}</strong></p>
          <p className="kosong">Minggu lalu: {rupiah(r.perbandingan_omzet_mingguan?.minggu_lalu || 0)}</p>
          <Batang data={omzet.map((o) => ({ label: o.bulan, value: Number(o.total_omzet) }))} format={rupiah} />
        </section>
        <section className="panel">
          <h2>Status membership</h2>
          {(r.status_membership_summary || []).length === 0 && <p className="kosong">Belum ada data.</p>}
          <Batang data={(r.status_membership_summary || []).map((s) => ({ label: s.status_membership, value: Number(s.jumlah) }))} />
        </section>
      </div>

      <div className="dash-cols">
        <section className="panel">
          <h2>Jam tersibuk</h2>
          {(r.jam_tersibuk || []).length === 0 && <p className="kosong">Belum ada data check-in.</p>}
          <Batang data={(r.jam_tersibuk || []).slice(0, 5).map((j) => ({ label: `${String(j.jam).padStart(2, "0")}:00`, value: Number(j.jumlah_kunjungan) }))} />
        </section>
        <section className="panel">
          <h2>Rating per kelas</h2>
          {(r.rating_per_kelas || []).length === 0 && <p className="kosong">Belum ada kelas.</p>}
          <ul className="list">
            {(r.rating_per_kelas || []).map((x) => (
              <li key={x.id}><span>{x.nama_kelas}<small>{x.total_ulasan} ulasan</small></span><strong>{x.rata_rata_rating ? `${x.rata_rata_rating} / 5` : "-"}</strong></li>
            ))}
          </ul>
        </section>
      </div>

      <section className="panel">
        <h2>Pembayaran</h2>
        {d.payments.length === 0 && !memuat && <p className="kosong">Belum ada pembayaran.</p>}
        <ul className="list">
          {d.payments.map((p) => (
            <li key={p.id}>
              <span>{p.memberships?.users?.nama}<small>ID {p.memberships?.users?.login_id} · {p.memberships?.membership_plans?.nama_paket} · {rupiah(p.nominal)} · {p.metode_bayar}</small></span>
              <select className={"sel-" + p.status_bayar} value={p.status_bayar} aria-label="Status pembayaran"
                onChange={(e) => jalankan(() => adm.ubahPembayaran(p.id, e.target.value), "Gagal memperbarui pembayaran.")}>
                <option value="unpaid">unpaid</option><option value="paid">paid</option><option value="refund">refund</option>
              </select>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Paket membership</h2>
        <ul className="list">
          {d.plans.map((p) => (
            <li key={p.id}>
              <span>{p.nama_paket}<small>{p.kategori_paket} · {p.durasi_hari} hari · {rupiah(p.harga)}</small></span>
              <span className="aksi-ganda">
                <input type="number" min="0" aria-label={`Harga baru ${p.nama_paket}`} placeholder="Harga baru" value={harga[p.id] ?? ""} style={{ width: "9rem" }}
                  onChange={(e) => setHarga({ ...harga, [p.id]: e.target.value })} />
                <button className="btn-sm" disabled={!harga[p.id]}
                  onClick={() => jalankan(() => adm.ubahPaket(p.id, { harga: Number(harga[p.id]) }), "Gagal mengubah harga.", () => setHarga({ ...harga, [p.id]: "" }))}>Simpan</button>
                <button className="btn-sm ghost"
                  onClick={() => window.confirm(`Hapus paket ${p.nama_paket}?`) && jalankan(() => adm.hapusPaket(p.id), "Paket tidak bisa dihapus (mungkin sudah dipakai membership).")}>Hapus</button>
              </span>
            </li>
          ))}
        </ul>
        <h3>Tambah paket</h3>
        <form className="dash-form" onSubmit={kirim(() => adm.tambahPaket(paket), "Gagal menambah paket.", () => setPaket(F.paket))}>
          <Isi label="Nama paket" form={paket} set={setPaket} k="nama_paket" required />
          <Isi label="Kategori" form={paket} set={setPaket} k="kategori_paket" opsi={KATEGORI_PAKET.map((k) => <option key={k} value={k}>{k}</option>)} />
          <Isi label="Harga (Rp)" form={paket} set={setPaket} k="harga" type="number" min="0" required />
          <Isi label="Durasi (hari)" form={paket} set={setPaket} k="durasi_hari" type="number" min="1" required />
          <button type="submit" className="btn-sm">Tambah paket</button>
        </form>
      </section>

      <div>
        <section className="panel">
          <h2>Tambah trainer</h2>
          <form className="dash-form" onSubmit={kirim(() => adm.buatTrainer(trainer), "Gagal membuat akun trainer.", () => setTrainer(F.trainer))}>
            <Isi label="Nama" form={trainer} set={setTrainer} k="nama" required />
            <Isi label="ID login (4–20 huruf/angka/_)" form={trainer} set={setTrainer} k="login_id" required minLength={4} maxLength={20} pattern="[A-Za-z0-9_]+" autoCapitalize="none" />
            <Isi label="Kata sandi (kosong = Trainer00)" form={trainer} set={setTrainer} k="password" type="password" autoComplete="new-password" />
            <Isi label="No. HP" form={trainer} set={setTrainer} k="no_hp" />
            <Isi label="Spesialisasi" form={trainer} set={setTrainer} k="spesialisasi" required />
            <Isi label="Bio" form={trainer} set={setTrainer} k="bio" type="textarea" />
            <Isi label="Tarif sesi (Rp)" form={trainer} set={setTrainer} k="tarif_sesi" type="number" min="0" />
            <button type="submit" className="btn-sm">Buat akun trainer</button>
          </form>
        </section>
      </div>

      <section className="panel">
        <h2>Kelas & jadwal ({d.classes.length} kelas)</h2>
        <p className="kosong">Hanya lihat. Kelas dan jadwal dibuat serta diubah oleh trainer masing-masing.</p>
        {d.classes.length === 0 && !memuat && <p className="kosong">Belum ada kelas.</p>}
        <ul className="list">
          {d.classes.map((c) => (
            <li key={c.id}>
              <span>{c.nama_kelas}<small>{c.kategori_kelas} · {c.level} · {c.trainers?.users?.nama || "-"}</small></span>
              <small>{(c.class_sessions || []).length} sesi{(c.class_sessions || [])[0] ? ` · mis. ${tanggal(c.class_sessions[0].tanggal)} ${jamSingkat(c.class_sessions[0].jam_mulai)}` : ""}</small>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Pengguna ({d.users.length})</h2>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Nama</th><th>ID</th><th>No. HP</th><th>Peran</th></tr></thead>
            <tbody>
              {d.users.map((u) => <tr key={u.id}><td>{u.nama}</td><td>{u.login_id}</td><td>{u.no_hp || "-"}</td><td>{u.role}</td></tr>)}
            </tbody>
          </table>
        </div>
      </section>
      <GantiPassword role="admin" />
    </DashShell>
  )
}
