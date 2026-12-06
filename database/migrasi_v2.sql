-- ==========================================================
-- MIGRASI v2 — jalankan SEKALI di Supabase > SQL Editor
-- untuk database yang sudah memakai schema lama (login pakai email).
-- Database baru/kosong: pakai schema.sql saja, tidak perlu file ini.
-- ==========================================================
BEGIN;

-- 1. Login memakai ID, bukan email
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_id VARCHAR(20);

-- Akun lama diberi ID dari bagian depan emailnya (sebelum '@'); bila kembar ditambah angka.
-- Hasil akhirnya ditampilkan di paling bawah supaya bisa diberitahukan ke pemilik akun.
UPDATE users u
SET login_id = x.id_baru
FROM (
  SELECT id,
         LEFT(base, CASE WHEN rn > 1 THEN 16 ELSE 20 END) || CASE WHEN rn > 1 THEN rn::text ELSE '' END AS id_baru
  FROM (
    SELECT id, base, ROW_NUMBER() OVER (PARTITION BY LOWER(base) ORDER BY id) AS rn
    FROM (
      SELECT id, COALESCE(NULLIF(REGEXP_REPLACE(SPLIT_PART(email, '@', 1), '[^A-Za-z0-9_]', '', 'g'), ''), 'user') AS base
      FROM users
    ) b
  ) r
) x
WHERE u.id = x.id AND u.login_id IS NULL;

ALTER TABLE users ALTER COLUMN login_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_login_id_lower_key ON users (LOWER(login_id));
ALTER TABLE users DROP COLUMN IF EXISTS email;

-- 2. Kategori kelas ditambah HIIT & Boxing (sesuai daftar program di website)
ALTER TABLE classes DROP CONSTRAINT IF EXISTS classes_kategori_kelas_check;
ALTER TABLE classes ADD CONSTRAINT classes_kategori_kelas_check
  CHECK (kategori_kelas IN ('yoga', 'zumba', 'spinning', 'strength', 'hiit', 'boxing'));

-- 3. Permintaan ganti password (member/trainer) yang harus disetujui admin
CREATE TABLE IF NOT EXISTS password_change_requests (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  password_baru TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'menunggu'
    CHECK (status IN ('menunggu', 'disetujui', 'ditolak', 'dibatalkan')),
  catatan_admin TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  diproses_at TIMESTAMPTZ,
  diproses_oleh BIGINT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS password_change_requests_status_idx ON password_change_requests (status, created_at DESC);
ALTER TABLE password_change_requests ENABLE ROW LEVEL SECURITY;

COMMIT;

-- ID login hasil migrasi:
SELECT id, login_id, nama, role FROM users ORDER BY id;
