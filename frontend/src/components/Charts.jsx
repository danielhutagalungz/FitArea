/* Grafik sederhana berbasis CSS (tanpa library) */

// Kolom vertikal. data: [{ label, value }]
export function Kolom({ data, format = (v) => v, tinggi = 160, label }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <div className="kolom-wrap" role="img" aria-label={label}>
      <div className="kolom" style={{ "--n": data.length, "--tinggi": tinggi + "px" }}>
        {data.map((d) => (
          <div key={d.label} className="kolom-item">
            <span className="kolom-nilai">{d.value ? format(d.value) : ""}</span>
            <span className="kolom-batang" style={{ height: (d.value / max) * 100 + "%" }}></span>
            <span className="kolom-label">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// Batang horizontal. data: [{ label, value, teks? }]
export function Batang({ data, max, format = (v) => v }) {
  const m = max || Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="batang">
      {data.map((d) => (
        <li key={d.label}>
          <span className="batang-label">{d.label}</span>
          <span className="batang-trek"><span style={{ width: (d.value / m) * 100 + "%" }}></span></span>
          <span className="batang-nilai">{d.teks ?? format(d.value)}</span>
        </li>
      ))}
    </ul>
  )
}
