const supabase = require('../config/supabase');

// Tanggal "YYYY-MM-DD" pada zona waktu gym (WIB), supaya tidak bergeser sehari di pagi hari
const keTanggal = (d) => new Date(d.getTime() + 7 * 3600 * 1000).toISOString().split('T')[0];
const tambahHari = (tgl, n) => {
  const d = new Date(tgl + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().split('T')[0];
};
const teksTanggal = (tgl) =>
  new Date(tgl + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Helper: cek apakah member memiliki membership aktif & belum kedaluwarsa
async function getActiveMembership(userId) {
  const today = keTanggal(new Date());
  const { data } = await supabase
    .from('memberships')
    .select('*, membership_plans(*)')
    .eq('user_id', userId)
    .eq('status_membership', 'aktif')
    .gte('tanggal_berakhir', today)
    .order('tanggal_berakhir', { ascending: false })
    .limit(1)
    .single();
  return data;
}

// 1. Ringkasan Data Member
exports.getMemberDashboard = async (req, res) => {
  try {
    const userId = req.user.id;
    const [memberships, bookings, attendances, classes] = await Promise.all([
      supabase
        .from('memberships')
        .select('*, membership_plans(*), payments(*)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      supabase
        .from('bookings')
        .select('*, class_sessions(*, classes(nama_kelas, kategori_kelas, level))')
        .eq('user_id', userId)
        .order('tanggal_booking', { ascending: false }),
      supabase
        .from('attendances')
        .select('*')
        .eq('user_id', userId)
        .order('waktu_checkin', { ascending: false }),
      supabase.from('classes').select('id, nama_kelas, kategori_kelas')
    ]);

    res.json({
      memberships: memberships.data || [],
      bookings: bookings.data || [],
      attendances: attendances.data || [],
      classes: classes.data || []
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 2. Pembelian paket: membuat tagihan (membership 'pending' + payment 'unpaid').
//    Pembayaran dilakukan lewat Midtrans Snap (lihat paymentController.js):
//    snap-token -> popup pembayaran -> webhook/sync -> payment 'paid' + membership 'aktif'.
exports.buyMembership = async (req, res) => {
  try {
    const { plan_id } = req.body;
    const userId = req.user.id;

    const { data: plan, error: planErr } = await supabase
      .from('membership_plans')
      .select('*')
      .eq('id', plan_id)
      .single();

    if (planErr || !plan) {
      return res.status(404).json({ message: 'Paket keanggotaan tidak ditemukan.' });
    }

    // Jika tagihan paket yang sama masih belum dibayar, pakai ulang (tidak membuat tagihan ganda)
    const { data: tertunda } = await supabase
      .from('memberships')
      .select('*, payments(*)')
      .eq('user_id', userId)
      .eq('plan_id', plan.id)
      .eq('status_membership', 'pending');
    const lama = (tertunda || []).find((m) => (m.payments || []).some((p) => p.status_bayar === 'unpaid'));
    if (lama) {
      const payment = lama.payments.find((p) => p.status_bayar === 'unpaid');
      return res.status(200).json({
        message: 'Kamu masih punya tagihan paket ini. Lanjutkan pembayaran.',
        membership: lama,
        payment
      });
    }

    // Tanggal di sini hanya perkiraan; tanggal resmi dihitung ulang saat pembayaran berhasil
    const aktif = await getActiveMembership(userId);
    const hariIni = keTanggal(new Date());
    const tanggal_mulai = aktif ? tambahHari(aktif.tanggal_berakhir, 1) : hariIni;
    const tanggal_berakhir = tambahHari(tanggal_mulai, plan.durasi_hari);

    const { data: membership, error: memErr } = await supabase
      .from('memberships')
      .insert([{ user_id: userId, plan_id: plan.id, tanggal_mulai, tanggal_berakhir, status_membership: 'pending' }])
      .select()
      .single();
    if (memErr) throw memErr;

    const { data: payment, error: payErr } = await supabase
      .from('payments')
      .insert([{ membership_id: membership.id, metode_bayar: 'Midtrans', nominal: plan.harga, status_bayar: 'unpaid' }])
      .select()
      .single();
    if (payErr) {
      await supabase.from('memberships').delete().eq('id', membership.id); // batalkan pesanan yang setengah jadi
      throw payErr;
    }

    res.status(201).json({ message: 'Tagihan dibuat. Silakan selesaikan pembayaran.', membership, payment });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 3. Pelunasan MANUAL oleh admin (mis. bayar tunai di kasir). Pembayaran online lewat paymentController.js
exports.payMembership = async (req, res) => {
  try {
    const { payment_id } = req.body;

    const { data: payment, error: fetchErr } = await supabase
      .from('payments')
      .select('*, memberships(user_id)')
      .eq('id', payment_id)
      .single();

    if (fetchErr || !payment) {
      return res.status(404).json({ message: 'Data pembayaran tidak ditemukan.' });
    }

    if (payment.memberships.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Tidak memiliki akses ke pembayaran ini.' });
    }

    // Update status pembayaran jadi 'paid'
    const { data: updatedPayment, error: payErr } = await supabase
      .from('payments')
      .update({
        status_bayar: 'paid',
        metode_bayar: 'Manual (kasir)',
        waktu_pembayaran: new Date().toISOString()
      })
      .eq('id', payment_id)
      .select()
      .single();

    if (payErr) throw payErr;

    // Aktifkan membership terkait
    await supabase
      .from('memberships')
      .update({ status_membership: 'aktif' })
      .eq('id', payment.membership_id);

    res.json({
      message: 'Pembayaran berhasil! Membership Anda kini aktif.',
      payment: updatedPayment
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 4. Booking Kelas (validasi membership aktif & kuota sesi)
exports.bookClass = async (req, res) => {
  try {
    const { session_id } = req.body;
    const userId = req.user.id;

    // Validasi membership aktif
    const activeMem = await getActiveMembership(userId);
    if (!activeMem) {
      return res.status(403).json({
        message: 'Booking ditolak. Anda tidak memiliki membership yang aktif.'
      });
    }

    // Ambil detail sesi kelas
    const { data: session, error: sesErr } = await supabase
      .from('class_sessions')
      .select('*')
      .eq('id', session_id)
      .single();

    if (sesErr || !session) {
      return res.status(404).json({ message: 'Sesi kelas tidak ditemukan.' });
    }

    // Cek apakah sudah pernah booking sesi ini
    const { data: existingBooking } = await supabase
      .from('bookings')
      .select('id')
      .eq('user_id', userId)
      .eq('session_id', session_id)
      .neq('status_booking', 'dibatalkan')
      .maybeSingle();

    if (existingBooking) {
      return res.status(400).json({ message: 'Anda sudah terdaftar pada sesi kelas ini.' });
    }

    // Hitung jumlah peserta terdaftar saat ini
    const { count, error: countErr } = await supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', session_id)
      .in('status_booking', ['dipesan', 'hadir']);

    if (countErr) throw countErr;

    if (count >= session.kuota) {
      return res.status(400).json({ message: 'Booking ditolak. Kuota kelas sudah penuh.' });
    }

    const { data: booking, error: bookErr } = await supabase
      .from('bookings')
      .insert([{
        user_id: userId,
        session_id,
        status_booking: 'dipesan'
      }])
      .select()
      .single();

    if (bookErr) throw bookErr;

    res.status(201).json({ message: 'Booking kelas berhasil!', booking });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 5. Batalkan Booking Kelas
exports.cancelBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { data, error } = await supabase
      .from('bookings')
      .update({ status_booking: 'dibatalkan' })
      .eq('id', bookingId)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ message: 'Booking berhasil dibatalkan.', booking: data });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 6. Check-in Gym (validasi masa aktif membership)
exports.checkIn = async (req, res) => {
  try {
    const userId = req.user.id;
    const activeMem = await getActiveMembership(userId);

    if (!activeMem) {
      return res.status(403).json({
        message: 'Check-in gagal. Membership Anda tidak aktif atau sudah kedaluwarsa.'
      });
    }

    // Pastikan tidak ada sesi check-in terbuka
    const { data: openSession } = await supabase
      .from('attendances')
      .select('id')
      .eq('user_id', userId)
      .is('waktu_checkout', null)
      .maybeSingle();

    if (openSession) {
      return res.status(400).json({ message: 'Anda masih dalam status check-in. Silakan check-out terlebih dahulu.' });
    }

    const { data, error } = await supabase
      .from('attendances')
      .insert([{ user_id: userId, waktu_checkin: new Date().toISOString() }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ message: 'Check-in berhasil! Selamat berlatih.', attendance: data });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 7. Check-out Gym (hitung durasi_menit otomatis)
exports.checkOut = async (req, res) => {
  try {
    const userId = req.user.id;
    const { data: openSession, error: findErr } = await supabase
      .from('attendances')
      .select('*')
      .eq('user_id', userId)
      .is('waktu_checkout', null)
      .order('waktu_checkin', { ascending: false })
      .limit(1)
      .single();

    if (findErr || !openSession) {
      return res.status(400).json({ message: 'Tidak ditemukan data check-in aktif.' });
    }

    const now = new Date();
    const checkinTime = new Date(openSession.waktu_checkin);
    const durasiMenit = Math.max(1, Math.round((now - checkinTime) / 60000));

    const { data, error } = await supabase
      .from('attendances')
      .update({
        waktu_checkout: now.toISOString(),
        durasi_menit: durasiMenit
      })
      .eq('id', openSession.id)
      .select()
      .single();

    if (error) throw error;
    res.json({
      message: `Check-out berhasil! Durasi latihan Anda: ${durasiMenit} menit.`,
      attendance: data
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 8. Memberi Review Kelas
exports.createReview = async (req, res) => {
  try {
    const { class_id, rating, komentar } = req.body;
    if (!(await getActiveMembership(req.user.id))) {
      return res.status(403).json({ message: 'Ulasan hanya untuk member dengan paket aktif. Silakan beli paket terlebih dahulu.' });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating harus bernilai antara 1 sampai 5.' });
    }

    const { data, error } = await supabase
      .from('reviews')
      .insert([{
        user_id: req.user.id,
        class_id,
        rating,
        komentar
      }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ message: 'Terima kasih atas ulasan Anda!', review: data });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};