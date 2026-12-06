import { useEffect, useState } from "react"
import api from "./api"

/* Data publik dari backend: GET /public/overview -> { plans, trainers, sessions, reviews }.
   Dipakai bersama oleh Hero, Tentang, Trainer, Jadwal, Membership, Daftar, dan dashboard member.
   Tidak ada data cadangan: bila server mati, nilai kosong dan error = true. */

const KOSONG = { plans: [], trainers: [], sessions: [], reviews: [] }
let cache = null
let tunggu = null

function muat() {
  if (cache) return Promise.resolve({ data: cache, error: false })
  tunggu ??= api.get("/public/overview")
    .then((res) => {
      const d = res.data || {}
      cache = {
        plans: (d.plans || []).map((p) => ({ ...p, harga: Number(p.harga), durasi_hari: Number(p.durasi_hari) })),
        trainers: d.trainers || [],
        sessions: d.sessions || [],
        reviews: d.reviews || [],
      }
      return { data: cache, error: false }
    })
    .catch(() => ({ data: KOSONG, error: true })) // tidak di-cache: dicoba lagi saat dibuka ulang
    .finally(() => { tunggu = null })
  return tunggu
}

// Buang cache supaya pemanggilan berikutnya mengambil data terbaru dari server
export function usePublikMuat() {
  return { muatUlang: () => { cache = null } }
}

export function usePublik() {
  const [s, setS] = useState(() => ({ data: cache || KOSONG, loading: !cache, error: false }))
  useEffect(() => {
    if (cache) return
    let batal = false
    muat().then((r) => { if (!batal) setS({ data: r.data, loading: false, error: r.error }) })
    return () => { batal = true }
  }, [])
  return s
}
