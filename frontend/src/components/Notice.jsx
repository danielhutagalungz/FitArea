export default function Notice({ pesan }) {
  if (!pesan || !pesan.teks) return null
  return <p className={"notice " + (pesan.ok ? "ok" : "err")} role="status">{pesan.teks}</p>
}
