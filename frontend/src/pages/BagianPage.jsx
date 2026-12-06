import PageShell from "../components/PageShell"
import Trainer from "../components/Trainer"
import Jadwal from "../components/Jadwal"
import Membership from "../components/Membership"
import Kontak from "../components/Kontak"

// Halaman tersendiri untuk bagian beranda (dipakai menu navbar saat sudah login).
// Komponen yang ditampilkan SAMA dengan di beranda.
const BAGIAN = { trainer: Trainer, jadwal: Jadwal, membership: Membership, kontak: Kontak }

export default function BagianPage({ bagian }) {
  const Isi = BAGIAN[bagian]
  return (
    <PageShell>
      <div className="bagian-wrap"><Isi /></div>
    </PageShell>
  )
}
