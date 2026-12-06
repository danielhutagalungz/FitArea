const supabase = require('../config/supabase');

const KATEGORI_KELAS = ['yoga', 'zumba', 'spinning', 'strength', 'hiit', 'boxing'];
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// Tanggal hari ini (YYYY-MM-DD) pada zona waktu gym (WIB)
const hariIniWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().split('T')[0];

// Profil trainer milik akun yang sedang login
async function getMyTrainer(userId) {
  const { data } = await supabase.from('trainers').select('*').eq('user_id', userId).maybeSingle();
  return data;
}

// Kelas harus milik trainer yang login
async function getMyClass(classId, trainerId) {
  const { data } = await supabase.from('classes').select('*').eq('id', classId).eq('trainer_id', trainerId).maybeSingle();
  return data;
}

// Sesi harus milik kelas trainer yang login
async function getMySession(sessionId, trainerId) {
  const { data: session } = await supabase.from('class_sessions').select('*').eq('id', sessionId).maybeSingle();
  if (!session) return null;
  const kelas = await getMyClass(session.class_id, trainerId);
  return kelas ? session : null;
}

async function jumlahPeserta(sessionId) {
  const { count } = await supabase
    .from('bookings')
    .select('id', { count: 'exact', head: true })
    .eq('session_id', sessionId)
    .in('status_booking', ['dipesan', 'hadir']);
  return count || 0;
}

function validasiSesi({ tanggal, jam_mulai, jam_selesai, kuota }, { cekMasaLalu }) {
  if (!DATE_REGEX.test(tanggal || '')) return 'Tanggal tidak valid.';
  if (cekMasaLalu && tanggal < hariIniWIB()) return 'Tanggal sesi tidak boleh di masa lalu.';
  if (!TIME_REGEX.test(jam_mulai || '') || !TIME_REGEX.test(jam_selesai || '')) return 'Format jam tidak valid.';
  if (jam_selesai <= jam_mulai) return 'Jam selesai harus lebih besar dari jam mulai.';
  if (!Number.isInteger(Number(kuota)) || Number(kuota) < 1) return 'Kuota minimal 1.';
  return null;
}

/* ---------- Jadwal & peserta ---------- */
exports.getTrainerSchedule = async (req, res) => {
  try {
    const trainer = await getMyTrainer(req.user.id);
    if (!trainer) {
      return res.status(404).json({ message: 'Profil trainer tidak ditemukan untuk akun ini.' });
    }

    const { data: classes, error: clsErr } = await supabase
      .from('classes')
      .select(`
        *,
        class_sessions (
          *,
          bookings (
            id,
            status_booking,
            tanggal_booking,
            users (id, nama, no_hp)
          )
        )
      `)
      .eq('trainer_id', trainer.id)
      .order('id', { ascending: true });

    if (clsErr) throw clsErr;
    res.json({ trainer, classes });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateParticipantStatus = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { status_booking } = req.body; // 'hadir' | 'tidak_hadir'

    if (!['hadir', 'tidak_hadir', 'dipesan'].includes(status_booking)) {
      return res.status(400).json({ message: 'Status tidak valid.' });
    }

    // Hanya peserta pada kelas milik trainer ini yang boleh diubah
    const trainer = await getMyTrainer(req.user.id);
    if (!trainer) return res.status(404).json({ message: 'Profil trainer tidak ditemukan.' });

    const { data: booking } = await supabase.from('bookings').select('id, session_id').eq('id', bookingId).maybeSingle();
    if (!booking || !(await getMySession(booking.session_id, trainer.id))) {
      return res.status(404).json({ message: 'Peserta tidak ditemukan pada kelas Anda.' });
    }

    const { data, error } = await supabase
      .from('bookings')
      .update({ status_booking })
      .eq('id', bookingId)
      .select()
      .single();

    if (error) throw error;
    res.json({ message: 'Status kehadiran peserta diperbarui.', booking: data });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ---------- Kelas (dikelola trainer) ---------- */
exports.createClass = async (req, res) => {
  try {
    const trainer = await getMyTrainer(req.user.id);
    if (!trainer) return res.status(404).json({ message: 'Profil trainer tidak ditemukan.' });

    const { nama_kelas, kategori_kelas, level } = req.body;
    if (!nama_kelas || !nama_kelas.trim()) return res.status(400).json({ message: 'Nama kelas wajib diisi.' });
    if (!KATEGORI_KELAS.includes(kategori_kelas)) return res.status(400).json({ message: 'Kategori kelas tidak valid.' });

    const { data, error } = await supabase
      .from('classes')
      .insert([{ nama_kelas: nama_kelas.trim(), kategori_kelas, level: (level || 'Semua Level').trim(), trainer_id: trainer.id }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ message: 'Kelas berhasil dibuat.', kelas: data });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateClass = async (req, res) => {
  try {
    const trainer = await getMyTrainer(req.user.id);
    if (!trainer) return res.status(404).json({ message: 'Profil trainer tidak ditemukan.' });
    if (!(await getMyClass(req.params.id, trainer.id))) return res.status(404).json({ message: 'Kelas tidak ditemukan.' });

    const { nama_kelas, kategori_kelas, level } = req.body;
    const perubahan = {};
    if (nama_kelas !== undefined) {
      if (!nama_kelas.trim()) return res.status(400).json({ message: 'Nama kelas wajib diisi.' });
      perubahan.nama_kelas = nama_kelas.trim();
    }
    if (kategori_kelas !== undefined) {
      if (!KATEGORI_KELAS.includes(kategori_kelas)) return res.status(400).json({ message: 'Kategori kelas tidak valid.' });
      perubahan.kategori_kelas = kategori_kelas;
    }
    if (level !== undefined) perubahan.level = level.trim() || 'Semua Level';

    const { data, error } = await supabase.from('classes').update(perubahan).eq('id', req.params.id).select().single();
    if (error) throw error;
    res.json({ message: 'Kelas berhasil diperbarui.', kelas: data });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteClass = async (req, res) => {
  try {
    const trainer = await getMyTrainer(req.user.id);
    if (!trainer) return res.status(404).json({ message: 'Profil trainer tidak ditemukan.' });
    if (!(await getMyClass(req.params.id, trainer.id))) return res.status(404).json({ message: 'Kelas tidak ditemukan.' });

    // Tolak bila masih ada peserta aktif pada sesi mendatang
    const { data: sesi } = await supabase.from('class_sessions').select('id').eq('class_id', req.params.id).gte('tanggal', hariIniWIB());
    for (const s of sesi || []) {
      if ((await jumlahPeserta(s.id)) > 0) {
        return res.status(400).json({ message: 'Kelas tidak bisa dihapus karena masih ada peserta pada sesi mendatang.' });
      }
    }

    const { error } = await supabase.from('classes').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ message: 'Kelas berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ---------- Jadwal / sesi kelas (dikelola trainer) ---------- */
exports.createSession = async (req, res) => {
  try {
    const trainer = await getMyTrainer(req.user.id);
    if (!trainer) return res.status(404).json({ message: 'Profil trainer tidak ditemukan.' });

    const { class_id, tanggal, jam_mulai, jam_selesai, kuota } = req.body;
    if (!(await getMyClass(class_id, trainer.id))) {
      return res.status(403).json({ message: 'Anda hanya bisa membuat jadwal untuk kelas milik Anda sendiri.' });
    }
    const salah = validasiSesi({ tanggal, jam_mulai, jam_selesai, kuota }, { cekMasaLalu: true });
    if (salah) return res.status(400).json({ message: salah });

    const { data, error } = await supabase
      .from('class_sessions')
      .insert([{ class_id, tanggal, jam_mulai, jam_selesai, kuota: Number(kuota) }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ message: 'Jadwal kelas berhasil ditambahkan.', sesi: data });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateSession = async (req, res) => {
  try {
    const trainer = await getMyTrainer(req.user.id);
    if (!trainer) return res.status(404).json({ message: 'Profil trainer tidak ditemukan.' });
    const lama = await getMySession(req.params.id, trainer.id);
    if (!lama) return res.status(404).json({ message: 'Jadwal tidak ditemukan.' });

    const baru = {
      tanggal: req.body.tanggal ?? lama.tanggal,
      jam_mulai: req.body.jam_mulai ?? lama.jam_mulai,
      jam_selesai: req.body.jam_selesai ?? lama.jam_selesai,
      kuota: req.body.kuota ?? lama.kuota,
    };
    // Tanggal di masa lalu hanya dicek bila tanggalnya diubah
    const salah = validasiSesi(baru, { cekMasaLalu: baru.tanggal !== lama.tanggal });
    if (salah) return res.status(400).json({ message: salah });

    const terisi = await jumlahPeserta(lama.id);
    if (Number(baru.kuota) < terisi) {
      return res.status(400).json({ message: `Kuota tidak boleh di bawah jumlah peserta saat ini (${terisi}).` });
    }

    const { data, error } = await supabase
      .from('class_sessions')
      .update({ ...baru, kuota: Number(baru.kuota) })
      .eq('id', lama.id)
      .select()
      .single();
    if (error) throw error;
    res.json({ message: 'Jadwal kelas berhasil diperbarui.', sesi: data });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteSession = async (req, res) => {
  try {
    const trainer = await getMyTrainer(req.user.id);
    if (!trainer) return res.status(404).json({ message: 'Profil trainer tidak ditemukan.' });
    const sesi = await getMySession(req.params.id, trainer.id);
    if (!sesi) return res.status(404).json({ message: 'Jadwal tidak ditemukan.' });

    if ((await jumlahPeserta(sesi.id)) > 0) {
      return res.status(400).json({ message: 'Jadwal tidak bisa dihapus karena sudah ada peserta yang booking.' });
    }

    const { error } = await supabase.from('class_sessions').delete().eq('id', sesi.id);
    if (error) throw error;
    res.json({ message: 'Jadwal kelas berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
