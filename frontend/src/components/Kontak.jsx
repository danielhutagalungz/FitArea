const ALAMAT = "Jl. Dr. Mansyur No. 99, Kampus USU, Medan, Sumatera Utara 20155"

export default function Kontak() {
  const kartu = [
    ["Alamat", ALAMAT, { href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(ALAMAT), label: "Buka di Google Maps" }],
    ["WhatsApp & Telepon", "0822-2658-5215", { href: "https://wa.me/6282226585215", label: "Chat WhatsApp" }],
    ["Email", "fitArea@gmail.com", { href: "mailto:fitArea@gmail.com", label: "Kirim email" }],
    ["Jam operasional", "Senin–Sabtu 05.00–23.00 WIB\nMinggu & libur 08.00–18.00 WIB", null],
  ]
  return (
    <section className="kontak" id="kontak">
      <h2>Kontak</h2>
      <p className="sub">Ada pertanyaan? Hubungi kami atau datang langsung ke gym</p>
      <div className="kontak-grid">
        {kartu.map(([judul, isi, aksi]) => (
          <article key={judul} className="kontak-kartu">
            <h3>{judul}</h3>
            <p>{isi}</p>
            {aksi && <a href={aksi.href} target="_blank" rel="noreferrer">{aksi.label} →</a>}
          </article>
        ))}
      </div>
    </section>
  )
}
