-- Aktifkan ekstensi UUID jika diperlukan
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==========================================
-- 1. MASTER DATA
-- ==========================================

CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  login_id VARCHAR(20) NOT NULL,          -- ID untuk login (contoh: Admin1). Tidak membedakan huruf besar/kecil
  nama VARCHAR(100) NOT NULL,
  password TEXT NOT NULL,
  no_hp VARCHAR(20),
  alamat TEXT,
  role VARCHAR(20) NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'trainer', 'member')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
-- ID login unik tanpa membedakan huruf besar/kecil
CREATE UNIQUE INDEX users_login_id_lower_key ON users (LOWER(login_id));

CREATE TABLE membership_plans (
  id BIGSERIAL PRIMARY KEY,
  nama_paket VARCHAR(100) NOT NULL,
  kategori_paket VARCHAR(30) NOT NULL CHECK (kategori_paket IN ('harian', 'bulanan', 'tahunan', 'dengan_trainer')),
  harga NUMERIC(12, 2) NOT NULL CHECK (harga >= 0),
  durasi_hari INT NOT NULL CHECK (durasi_hari > 0)
);

CREATE TABLE trainers (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  spesialisasi VARCHAR(100) NOT NULL,
  bio TEXT,
  tarif_sesi NUMERIC(12, 2) DEFAULT 0
);

CREATE TABLE classes (
  id BIGSERIAL PRIMARY KEY,
  nama_kelas VARCHAR(100) NOT NULL,
  kategori_kelas VARCHAR(30) NOT NULL CHECK (kategori_kelas IN ('yoga', 'zumba', 'spinning', 'strength', 'hiit', 'boxing')),
  level VARCHAR(30) NOT NULL DEFAULT 'Semua Level',
  trainer_id BIGINT NOT NULL REFERENCES trainers(id) ON DELETE RESTRICT
);

-- ==========================================
-- 2. TRANSAKSI & AKTIVITAS
-- ==========================================

CREATE TABLE memberships (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id BIGINT NOT NULL REFERENCES membership_plans(id) ON DELETE RESTRICT,
  tanggal_mulai DATE NOT NULL,
  tanggal_berakhir DATE NOT NULL,
  status_membership VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status_membership IN ('pending', 'aktif', 'kedaluwarsa', 'dibekukan')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE payments (
  id BIGSERIAL PRIMARY KEY,
  membership_id BIGINT NOT NULL REFERENCES memberships(id) ON DELETE CASCADE,
  waktu_pembayaran TIMESTAMPTZ,
  metode_bayar VARCHAR(50) NOT NULL,
  nominal NUMERIC(12, 2) NOT NULL,
  status_bayar VARCHAR(20) NOT NULL DEFAULT 'unpaid'
    CHECK (status_bayar IN ('unpaid', 'paid', 'refund')),
  -- Payment gateway Midtrans Snap
  midtrans_order_id VARCHAR(60),
  midtrans_transaction_id VARCHAR(100),
  midtrans_status VARCHAR(30),
  snap_token TEXT,
  snap_redirect_url TEXT
);
CREATE UNIQUE INDEX payments_midtrans_order_id_key ON payments (midtrans_order_id) WHERE midtrans_order_id IS NOT NULL;

CREATE TABLE class_sessions (
  id BIGSERIAL PRIMARY KEY,
  class_id BIGINT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL,
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  kuota INT NOT NULL CHECK (kuota > 0)
);

CREATE TABLE bookings (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id BIGINT NOT NULL REFERENCES class_sessions(id) ON DELETE CASCADE,
  tanggal_booking TIMESTAMPTZ DEFAULT NOW(),
  status_booking VARCHAR(20) NOT NULL DEFAULT 'dipesan'
    CHECK (status_booking IN ('dipesan', 'dibatalkan', 'hadir', 'tidak_hadir'))
);

CREATE TABLE attendances (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  waktu_checkin TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  waktu_checkout TIMESTAMPTZ,
  durasi_menit INT
);

CREATE TABLE reviews (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id BIGINT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  komentar TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Permintaan ganti password member/trainer (harus disetujui admin).
-- password_baru berisi HASH bcrypt, bukan teks asli; baru dipakai bila admin menyetujui.
CREATE TABLE password_change_requests (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  password_baru TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'menunggu'
    CHECK (status IN ('menunggu', 'disetujui', 'ditolak', 'dibatalkan')),
  jenis VARCHAR(10) NOT NULL DEFAULT 'ganti' CHECK (jenis IN ('ganti', 'lupa')), -- 'lupa' = diajukan dari halaman login tanpa password lama
  catatan_admin TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  diproses_at TIMESTAMPTZ,
  diproses_oleh BIGINT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX password_change_requests_status_idx ON password_change_requests (status, created_at DESC);
-- Hanya backend (service role) yang boleh mengakses tabel ini

-- ==========================================
-- 3. FUNGSI RPC LAPORAN DASHBOARD ADMIN
-- ==========================================

CREATE OR REPLACE FUNCTION get_admin_dashboard_report()
RETURNS JSON
LANGUAGE plpgsql
AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    -- 1. Total omzet per bulan (SUM)
    'omzet_bulanan', (
      SELECT COALESCE(json_agg(t), '[]'::json)
      FROM (
        SELECT
          TO_CHAR(DATE_TRUNC('month', waktu_pembayaran), 'YYYY-MM') AS bulan,
          SUM(nominal) AS total_omzet
        FROM payments
        WHERE status_bayar = 'paid' AND waktu_pembayaran IS NOT NULL
        GROUP BY DATE_TRUNC('month', waktu_pembayaran)
        ORDER BY bulan DESC
        LIMIT 12
      ) t
    ),
    -- 2. Rata-rata rating per kelas (AVG)
    'rating_per_kelas', (
      SELECT COALESCE(json_agg(t), '[]'::json)
      FROM (
        SELECT
          c.id,
          c.nama_kelas,
          c.kategori_kelas,
          ROUND(AVG(r.rating)::numeric, 2) AS rata_rata_rating,
          COUNT(r.id) AS total_ulasan
        FROM classes c
        LEFT JOIN reviews r ON r.class_id = c.id
        GROUP BY c.id, c.nama_kelas, c.kategori_kelas
        ORDER BY rata_rata_rating DESC NULLS LAST
      ) t
    ),
    -- 3. Kelas terpopuler (COUNT & GROUP BY kategori)
    'kelas_terpopuler_kategori', (
      SELECT COALESCE(json_agg(t), '[]'::json)
      FROM (
        SELECT
          c.kategori_kelas,
          COUNT(b.id) AS total_booking
        FROM classes c
        LEFT JOIN class_sessions cs ON cs.class_id = c.id
        LEFT JOIN bookings b ON b.session_id = cs.id AND b.status_booking != 'dibatalkan'
        GROUP BY c.kategori_kelas
        ORDER BY total_booking DESC
      ) t
    ),
    -- 4. Jam tersibuk gym berdasarkan check-in
    'jam_tersibuk', (
      SELECT COALESCE(json_agg(t), '[]'::json)
      FROM (
        SELECT
          EXTRACT(HOUR FROM waktu_checkin AT TIME ZONE 'Asia/Jakarta')::INT AS jam,
          COUNT(id) AS jumlah_kunjungan
        FROM attendances
        GROUP BY jam
        ORDER BY jumlah_kunjungan DESC
      ) t
    ),
    -- 5. Jumlah member per status membership
    'status_membership_summary', (
      SELECT COALESCE(json_agg(t), '[]'::json)
      FROM (
        SELECT
          status_membership,
          COUNT(id) AS jumlah
        FROM memberships
        GROUP BY status_membership
      ) t
    ),
    -- 6. Perbandingan omzet minggu ini vs minggu lalu
    'perbandingan_omzet_mingguan', (
      SELECT json_build_object(
        'minggu_ini', COALESCE((
          SELECT SUM(nominal) FROM payments
          WHERE status_bayar = 'paid'
            AND waktu_pembayaran >= DATE_TRUNC('week', NOW())
        ), 0),
        'minggu_lalu', COALESCE((
          SELECT SUM(nominal) FROM payments
          WHERE status_bayar = 'paid'
            AND waktu_pembayaran >= DATE_TRUNC('week', NOW()) - INTERVAL '7 days'
            AND waktu_pembayaran < DATE_TRUNC('week', NOW())
        ), 0)
      )
    )
  ) INTO result;

  RETURN result;
END;
$$;

-- ==========================================
-- 3b. Keamanan: aktifkan RLS di semua tabel tanpa policy publik. Backend memakai service_role (melewati RLS),
-- sehingga akses langsung ke database lewat anon key (mis. membaca hash password) tertutup.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE trainers ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendances ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_change_requests ENABLE ROW LEVEL SECURITY;
-- Laporan admin hanya boleh dipanggil backend (service_role), bukan lewat anon key
REVOKE EXECUTE ON FUNCTION get_admin_dashboard_report() FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN REVOKE EXECUTE ON FUNCTION get_admin_dashboard_report() FROM anon; END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE EXECUTE ON FUNCTION get_admin_dashboard_report() FROM authenticated; END IF;
END $$;

-- ==========================================
-- 4. SEED PAKET MEMBERSHIP (akun admin & trainer ada di seed.sql)
-- ==========================================
INSERT INTO membership_plans (nama_paket, kategori_paket, harga, durasi_hari) VALUES
('Daily Pass Visit', 'harian', 50000, 1),
('Monthly Reguler', 'bulanan', 350000, 30),
('Annual Pro Member', 'tahunan', 3600000, 365),
('Personal Trainer Bundle (30 Hari)', 'dengan_trainer', 1200000, 30);