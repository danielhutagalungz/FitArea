-- ==========================================================
-- MIGRASI v3 — jalankan SEKALI di Supabase > SQL Editor (setelah migrasi_v2.sql)
-- 1) fitur "lupa password"  2) RLS di semua tabel
-- ==========================================================
BEGIN;
ALTER TABLE password_change_requests ADD COLUMN IF NOT EXISTS jenis VARCHAR(10) NOT NULL DEFAULT 'ganti';
ALTER TABLE password_change_requests DROP CONSTRAINT IF EXISTS password_change_requests_jenis_check;
ALTER TABLE password_change_requests ADD CONSTRAINT password_change_requests_jenis_check CHECK (jenis IN ('ganti', 'lupa'));

-- Keamanan: aktifkan RLS di semua tabel tanpa policy publik. Backend memakai service_role (melewati RLS),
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
COMMIT;
