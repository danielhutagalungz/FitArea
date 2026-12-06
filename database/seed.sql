-- ==========================================================
-- SEED DATA DUMMY — jalankan SETELAH schema.sql (atau migrasi_v2.sql)
-- Aman dijalankan ulang: data yang sudah ada tidak digandakan.
--
--   Admin   : ID Admin1                 | password Admin00
--   Trainer : ID Trainer1 s/d Trainer5  | password Trainer00
--
-- Jadwal kelas dibuat 4 minggu ke depan dihitung dari hari ini (WIB),
-- jadi jalankan lagi file ini bila jadwal sudah habis.
-- ==========================================================

-- 1. Akun (password disimpan sebagai hash bcrypt)
INSERT INTO users (login_id, nama, password, no_hp, alamat, role) VALUES
('Admin1',   'Administrator FitArea', '$2a$10$FUHz4Sp.xu6aiJKstne46eK/Ocv18WQv6Om.jxj/ojoCKcXs6uy2i', '081200000000', 'Medan', 'admin'),
('Trainer1', 'Rizky Pratama',  '$2a$10$d4WmsZrMqZKQErR84z4ODuK8IurXjyQUXoeVFTtrojH7FZQZZgvx2', '081200000001', 'Medan', 'trainer'),
('Trainer2', 'Dewi Lestari',   '$2a$10$AYrIidXplnYVHL3YCzlmyuAja9yGocGyHZrbRw01Rnle7pKyEhMOy', '081200000002', 'Medan', 'trainer'),
('Trainer3', 'Bagas Saputra',  '$2a$10$aRs.VGOQSH7Z283VSInSO.yyz9Yo.IffMcGMShHMHv.ncjkpPP006', '081200000003', 'Medan', 'trainer'),
('Trainer4', 'Putri Anindya',  '$2a$10$0wOHbh5uvUlSZh9k7oggSOQPINrz0hzGSvqHJQIMpAwINgVmlHnYC', '081200000004', 'Medan', 'trainer'),
('Trainer5', 'Fajar Nugroho',  '$2a$10$Jq41diLqK2S.LsgL1Hxh1u6gc6G2QN.by68rYacUqI22Y5IJ7bV/S', '081200000005', 'Medan', 'trainer')
ON CONFLICT DO NOTHING;

-- 2. Profil trainer
INSERT INTO trainers (user_id, spesialisasi, bio, tarif_sesi)
SELECT u.id, v.spesialisasi, v.bio, v.tarif
FROM (VALUES
  ('Trainer1', 'Yoga & Mobility',   'Instruktur yoga bersertifikat dengan fokus fleksibilitas dan pernapasan.', 150000),
  ('Trainer2', 'Zumba & Dance Fit', 'Membawakan kelas menari yang seru untuk membakar kalori.',                 150000),
  ('Trainer3', 'Spinning & Cardio', 'Spesialis latihan endurance dan kesehatan jantung di atas sepeda indoor.', 175000),
  ('Trainer4', 'Strength Training', 'Membimbing teknik angkat beban yang aman untuk pemula hingga menengah.',   200000),
  ('Trainer5', 'HIIT & Boxing',     'Pelatih interval intensitas tinggi dan teknik dasar tinju.',               200000)
) AS v(login_id, spesialisasi, bio, tarif)
JOIN users u ON LOWER(u.login_id) = LOWER(v.login_id)
WHERE NOT EXISTS (SELECT 1 FROM trainers t WHERE t.user_id = u.id);

-- 3. Kelas milik tiap trainer
INSERT INTO classes (nama_kelas, kategori_kelas, level, trainer_id)
SELECT v.nama_kelas, v.kategori, v.level, t.id
FROM (VALUES
  ('Trainer1', 'Morning Yoga Flow',    'yoga',     'Semua Level'),
  ('Trainer1', 'Yoga Relax Malam',     'yoga',     'Pemula'),
  ('Trainer2', 'Zumba Party',          'zumba',    'Pemula'),
  ('Trainer3', 'Spinning Endurance',   'spinning', 'Menengah'),
  ('Trainer4', 'Strength Foundation',  'strength', 'Semua Level'),
  ('Trainer5', 'HIIT Burn',            'hiit',     'Menengah'),
  ('Trainer5', 'Boxing Basics',        'boxing',   'Pemula')
) AS v(login_id, nama_kelas, kategori, level)
JOIN users u ON LOWER(u.login_id) = LOWER(v.login_id)
JOIN trainers t ON t.user_id = u.id
WHERE NOT EXISTS (SELECT 1 FROM classes c WHERE c.trainer_id = t.id AND c.nama_kelas = v.nama_kelas);

-- 4. Waktu kelas: pola mingguan (hari: 1=Senin ... 6=Sabtu), diulang 28 hari ke depan
INSERT INTO class_sessions (class_id, tanggal, jam_mulai, jam_selesai, kuota)
SELECT c.id, d::date, p.jam_mulai::time, p.jam_selesai::time, p.kuota
FROM (VALUES
  -- nama_kelas,          hari, mulai,   selesai, kuota
  ('Morning Yoga Flow',   1, '06:00', '07:00', 15),
  ('Morning Yoga Flow',   3, '06:00', '07:00', 15),
  ('Morning Yoga Flow',   5, '06:00', '07:00', 15),
  ('Yoga Relax Malam',    2, '19:30', '20:30', 12),
  ('Yoga Relax Malam',    4, '19:30', '20:30', 12),
  ('Zumba Party',         2, '18:30', '19:30', 25),
  ('Zumba Party',         4, '18:30', '19:30', 25),
  ('Zumba Party',         6, '09:00', '10:00', 25),
  ('Spinning Endurance',  1, '18:00', '19:00', 20),
  ('Spinning Endurance',  3, '18:00', '19:00', 20),
  ('Spinning Endurance',  6, '07:00', '08:00', 20),
  ('Strength Foundation', 1, '17:00', '18:15', 12),
  ('Strength Foundation', 3, '17:00', '18:15', 12),
  ('Strength Foundation', 5, '17:00', '18:15', 12),
  ('HIIT Burn',           2, '06:00', '06:45', 20),
  ('HIIT Burn',           4, '06:00', '06:45', 20),
  ('Boxing Basics',       5, '19:00', '20:00', 16),
  ('Boxing Basics',       6, '16:00', '17:00', 16)
) AS p(nama_kelas, hari, jam_mulai, jam_selesai, kuota)
JOIN classes c ON c.nama_kelas = p.nama_kelas
JOIN trainers t ON t.id = c.trainer_id
JOIN users u ON u.id = t.user_id AND u.login_id ~* '^Trainer[1-5]$'
CROSS JOIN generate_series((NOW() AT TIME ZONE 'Asia/Jakarta')::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date + 27, INTERVAL '1 day') AS d
WHERE EXTRACT(DOW FROM d) = p.hari
  AND NOT EXISTS (
    SELECT 1 FROM class_sessions cs
    WHERE cs.class_id = c.id AND cs.tanggal = d::date AND cs.jam_mulai = p.jam_mulai::time
  );
