const bcrypt = require('bcryptjs');
const supabase = require('../config/supabase');

// 1. Dashboard Laporan (memanggil fungsi SQL RPC)
exports.getDashboardReport = async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_admin_dashboard_report');
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 2. CRUD Membership Plans
exports.createPlan = async (req, res) => {
  try {
    const { data, error } = await supabase.from('membership_plans').insert([req.body]).select().single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updatePlan = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('membership_plans')
      .update(req.body)
      .eq('id', req.params.id)
      .select()
      .single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deletePlan = async (req, res) => {
  try {
    const { error } = await supabase.from('membership_plans').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ message: 'Paket berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 3. CRUD Users & Trainers
exports.getAllUsers = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, login_id, nama, no_hp, alamat, role, created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createTrainerAccount = async (req, res) => {
  try {
    const { nama, login_id, password, no_hp, alamat, spesialisasi, bio, tarif_sesi } = req.body;

    if (!nama || !login_id || !spesialisasi) {
      return res.status(400).json({ message: 'Nama, ID, dan spesialisasi wajib diisi.' });
    }
    if (!/^[A-Za-z0-9_]{4,20}$/.test(login_id)) {
      return res.status(400).json({ message: 'ID harus 4-20 karakter: huruf, angka, atau underscore (_).' });
    }
    if (password && password.length < 6) {
      return res.status(400).json({ message: 'Password minimal 6 karakter.' });
    }

    const { data: dipakai } = await supabase
      .from('users').select('id').ilike('login_id', login_id.replace(/[\\%_]/g, (c) => '\\' + c)).maybeSingle();
    if (dipakai) return res.status(400).json({ message: 'ID sudah dipakai. Silakan pilih ID lain.' });

    const hashedPassword = await bcrypt.hash(password || 'Trainer00', 10);

    const { data: user, error: userErr } = await supabase
      .from('users')
      .insert([{ nama, login_id, password: hashedPassword, no_hp: no_hp || null, alamat: alamat || null, role: 'trainer' }])
      .select('id, login_id, nama, no_hp, alamat, role, created_at')
      .single();
    if (userErr) throw userErr;

    const { data: trainer, error: trErr } = await supabase
      .from('trainers')
      .insert([{ user_id: user.id, spesialisasi, bio: bio || null, tarif_sesi: tarif_sesi || 0 }])
      .select()
      .single();
    if (trErr) {
      await supabase.from('users').delete().eq('id', user.id); // jangan tinggalkan akun trainer tanpa profil
      throw trErr;
    }

    res.status(201).json({ message: 'Akun trainer berhasil dibuat.', user, trainer });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 4. Kelas & sesi (HANYA LIHAT — pengelolaan kelas/jadwal dilakukan trainer)
exports.getAllClasses = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('classes')
      .select('*, trainers(id, spesialisasi, users(nama)), class_sessions(*)');
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 5. Manajemen Pembayaran (Verifikasi / Refund)
exports.getAllPayments = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('payments')
      .select('*, memberships(id, status_membership, users(nama, login_id), membership_plans(nama_paket))')
      .order('id', { ascending: false });
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updatePaymentStatus = async (req, res) => {
  try {
    const { status_bayar } = req.body; // 'unpaid' | 'paid' | 'refund'
    const { data: payment, error } = await supabase
      .from('payments')
      .update({
        status_bayar,
        waktu_pembayaran: status_bayar === 'paid' ? new Date().toISOString() : null
      })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    // Sinkronkan status membership
    const newMemStatus = status_bayar === 'paid' ? 'aktif' : status_bayar === 'refund' ? 'dibekukan' : 'pending';
    await supabase
      .from('memberships')
      .update({ status_membership: newMemStatus })
      .eq('id', payment.membership_id);

    res.json({ message: 'Status pembayaran & membership diperbarui.', payment });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 6. Permintaan ganti password (member & trainer) — admin menyetujui / menolak
exports.getPasswordRequests = async (req, res) => {
  try {
    const { status } = req.query; // opsional: ?status=menunggu
    let q = supabase
      .from('password_change_requests')
      .select('id, status, jenis, catatan_admin, created_at, diproses_at, users!password_change_requests_user_id_fkey(id, login_id, nama, role)')
      .order('created_at', { ascending: false })
      .limit(100);
    if (status) q = q.eq('status', status);
    const { data, error } = await q;
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.decidePasswordRequest = async (req, res) => {
  try {
    const { keputusan, catatan } = req.body; // 'setuju' | 'tolak'
    if (!['setuju', 'tolak'].includes(keputusan)) {
      return res.status(400).json({ message: "Keputusan harus 'setuju' atau 'tolak'." });
    }

    const { data: reqRow, error: findErr } = await supabase
      .from('password_change_requests')
      .select('*')
      .eq('id', req.params.id)
      .single();
    if (findErr || !reqRow) return res.status(404).json({ message: 'Permintaan tidak ditemukan.' });
    if (reqRow.status !== 'menunggu') {
      return res.status(400).json({ message: 'Permintaan ini sudah diproses.' });
    }

    if (keputusan === 'setuju') {
      const { error: upErr } = await supabase.from('users').update({ password: reqRow.password_baru }).eq('id', reqRow.user_id);
      if (upErr) throw upErr;
    }

    const { error } = await supabase
      .from('password_change_requests')
      .update({
        status: keputusan === 'setuju' ? 'disetujui' : 'ditolak',
        catatan_admin: catatan || null,
        diproses_at: new Date().toISOString(),
        diproses_oleh: req.user.id
      })
      .eq('id', reqRow.id);
    if (error) throw error;

    res.json({ message: keputusan === 'setuju' ? 'Permintaan disetujui. Password pengguna sudah diganti.' : 'Permintaan ditolak.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
