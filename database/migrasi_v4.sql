-- ==========================================================
-- MIGRASI v4 — payment gateway Midtrans. Jalankan SEKALI di Supabase > SQL Editor.
-- Aman dijalankan ulang (IF NOT EXISTS), termasuk bila kolom ini sudah pernah ditambahkan manual.
-- ==========================================================
ALTER TABLE payments ADD COLUMN IF NOT EXISTS midtrans_order_id VARCHAR(60);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS midtrans_transaction_id VARCHAR(100);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS midtrans_status VARCHAR(30);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS snap_token TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS snap_redirect_url TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS payments_midtrans_order_id_key ON payments (midtrans_order_id) WHERE midtrans_order_id IS NOT NULL;
