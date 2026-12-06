const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const supabase = require('../config/supabase');

// ID login: 4-20 karakter, huruf/angka/underscore (contoh: Admin1, andi_pratama)
const ID_REGEX = /^[A-Za-z0-9_]{4,20}$/;
const PASSWORD_MIN = 6;

// Pencocokan ID tidak membedakan huruf besar/kecil ("admin1" = "Admin1").
// Karakter khusus LIKE di-escape supaya ID diperlakukan sebagai teks biasa.
const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => '\\' + c);
const cariByLoginId = (loginId) =>
  supabase.from('users').select('*').ilike('login_id', escapeLike(loginId)).maybeSingle();

const buatToken = (u) =>
  jwt.sign(
    { id: u.id, login_id: u.login_id, role: u.role, nama: u.nama },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

const KOLOM_PUBLIK = 'id, login_id, nama, no_hp, alamat, role, created_at';

exports.register = async (req, res) => {
  try {
    const { nama, login_id, password, no_hp, alamat } = req.body;

    if (!nama || !login_id || !password) {
      return res.status(400).json({ message: 'Nama, ID, dan password wajib diisi.' });
    }
    if (!ID_REGEX.test(login_id)) {
      return res.status(400).json({ message: 'ID harus 4-20 karakter: huruf, angka, atau underscore (_).' });
    }
    if (password.length < PASSWORD_MIN) {
      return res.status(400).json({ message: `Password minimal ${PASSWORD_MIN} karakter.` });
    }

    const { data: existingUser } = await cariByLoginId(login_id);
    if (existingUser) {
      return res.status(400).json({ message: 'ID sudah dipakai. Silakan pilih ID lain.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Registrasi publik selalu menjadi 'member'
    const { data: newUser, error } = await supabase
      .from('users')
      .insert([{
        nama,
        login_id,
        password: hashedPassword,
        no_hp: no_hp || null,
        alamat: alamat || null,
        role: 'member'
      }])
      .select(KOLOM_PUBLIK)
      .single();

    if (error) throw error;

    res.status(201).json({ message: 'Registrasi berhasil!', token: buatToken(newUser), user: newUser });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { login_id, password } = req.body;
    if (!login_id || !password) {
      return res.status(400).json({ message: 'ID dan password wajib diisi.' });
    }

    const { data: user } = await cariByLoginId(String(login_id).trim());
    // Pesan sengaja sama untuk "ID tidak ada" dan "password salah"
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'ID atau password salah.' });
    }

    const { password: _, ...userWithoutPassword } = user;
    res.json({ message: 'Login berhasil!', token: buatToken(user), user: userWithoutPassword });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const { data: user, error } = await supabase
      .from('users')
      .select(KOLOM_PUBLIK)
      .eq('id', req.user.id)
      .single();

    if (error) throw error;
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ==========================================================
   GANTI PASSWORD
   - admin            : langsung berubah (wajib password lama)
   - member / trainer : membuat PERMINTAAN, baru berubah setelah disetujui admin
   ========================================================== */
exports.changePassword = async (req, res) => {
  try {
    const { password_lama, password_baru } = req.body;
    if (!password_lama || !password_baru) {
      return res.status(400).json({ message: 'Password lama dan password baru wajib diisi.' });
    }
    if (password_baru.length < PASSWORD_MIN) {
      return res.status(400).json({ message: `Password baru minimal ${PASSWORD_MIN} karakter.` });
    }
    if (password_baru === password_lama) {
      return res.status(400).json({ message: 'Password baru tidak boleh sama dengan password lama.' });
    }

    const { data: user, error } = await supabase.from('users').select('id, password, role').eq('id', req.user.id).single();
    if (error || !user) return res.status(404).json({ message: 'Akun tidak ditemukan.' });

    if (!(await bcrypt.compare(password_lama, user.password))) {
      return res.status(400).json({ message: 'Password lama salah.' });
    }

    const hashBaru = await bcrypt.hash(password_baru, 10);

    // Admin: langsung diganti
    if (user.role === 'admin') {
      const { error: upErr } = await supabase.from('users').update({ password: hashBaru }).eq('id', user.id);
      if (upErr) throw upErr;
      return res.json({ message: 'Password berhasil diganti.', langsung: true });
    }

    // Member & trainer: ajukan ke admin. Satu akun hanya boleh punya satu permintaan menunggu;
    // pengajuan baru menggantikan yang lama.
    const { data: pending } = await supabase
      .from('password_change_requests')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'menunggu')
      .maybeSingle();

    if (pending) {
      const { data, error: upErr } = await supabase
        .from('password_change_requests')
        .update({ password_baru: hashBaru, created_at: new Date().toISOString() })
        .eq('id', pending.id)
        .select('id, status, created_at')
        .single();
      if (upErr) throw upErr;
      return res.json({ message: 'Permintaan sebelumnya diperbarui. Menunggu persetujuan admin.', langsung: false, request: data });
    }

    const { data, error: insErr } = await supabase
      .from('password_change_requests')
      .insert([{ user_id: user.id, password_baru: hashBaru, status: 'menunggu' }])
      .select('id, status, created_at')
      .single();
    if (insErr) throw insErr;

    res.status(201).json({ message: 'Permintaan ganti password terkirim. Menunggu persetujuan admin.', langsung: false, request: data });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Riwayat permintaan ganti password milik sendiri (untuk menampilkan status)
exports.myPasswordRequests = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('password_change_requests')
      .select('id, status, catatan_admin, created_at, diproses_at')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Batalkan permintaan yang masih menunggu
exports.cancelPasswordRequest = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('password_change_requests')
      .update({ status: 'dibatalkan', diproses_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .eq('status', 'menunggu')
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: 'Permintaan tidak ditemukan atau sudah diproses.' });
    res.json({ message: 'Permintaan ganti password dibatalkan.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ==========================================================
   LUPA PASSWORD (publik, tanpa login)
   Diverifikasi dengan ID + nomor HP terdaftar, lalu MENUNGGU persetujuan admin.
   Hanya member & trainer; admin tidak bisa lewat jalur ini. Respons selalu sama
   supaya orang luar tidak bisa menebak ID mana yang ada.
   ========================================================== */
const normalHp = (v) => String(v || '').replace(/\D/g, '').replace(/^62/, '0');

exports.forgotPassword = async (req, res) => {
  try {
    const { login_id, no_hp, password_baru } = req.body;
    if (!login_id || !no_hp || !password_baru) {
      return res.status(400).json({ message: 'ID, nomor HP, dan password baru wajib diisi.' });
    }
    if (password_baru.length < PASSWORD_MIN) {
      return res.status(400).json({ message: `Password baru minimal ${PASSWORD_MIN} karakter.` });
    }

    const balasan = { message: 'Jika ID dan nomor HP cocok, permintaan reset password dikirim dan menunggu persetujuan admin.' };

    const { data: user } = await cariByLoginId(String(login_id).trim());
    if (!user || user.role === 'admin' || !user.no_hp || normalHp(user.no_hp) !== normalHp(no_hp)) {
      return res.json(balasan);
    }

    const hashBaru = await bcrypt.hash(password_baru, 10);
    const { data: pending } = await supabase
      .from('password_change_requests').select('id').eq('user_id', user.id).eq('status', 'menunggu').maybeSingle();

    if (pending) {
      await supabase.from('password_change_requests')
        .update({ password_baru: hashBaru, jenis: 'lupa', created_at: new Date().toISOString() }).eq('id', pending.id);
    } else {
      await supabase.from('password_change_requests')
        .insert([{ user_id: user.id, password_baru: hashBaru, status: 'menunggu', jenis: 'lupa' }]);
    }
    res.json(balasan);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
