const supabase = require('../config/supabase');
const midtrans = require('../config/midtrans');

const ORDER_PREFIX = 'FA';

// Tanggal "YYYY-MM-DD" zona WIB dan penambahan hari (sama dengan helper di memberController)
const keTanggal = (d) => new Date(d.getTime() + 7 * 3600 * 1000).toISOString().split('T')[0];
const tambahHari = (tgl, n) => {
  const d = new Date(tgl + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().split('T')[0];
};

// order_id Midtrans maks 50 karakter: FA-<payment_id>-<timestamp>
const buatOrderId = (paymentId) => `${ORDER_PREFIX}-${paymentId}-${Date.now()}`;
const paymentIdDariOrderId = (orderId) => {
  const m = /^FA-(\d+)-\d+$/.exec(String(orderId || ''));
  return m ? Number(m[1]) : null;
};

async function ambilPayment(paymentId) {
  const { data, error } = await supabase
    .from('payments')
    .select('*, memberships(id, user_id, membership_plans(id, nama_paket, durasi_hari), users(nama, no_hp))')
    .eq('id', paymentId)
    .single();
  if (error || !data) return null;
  return data;
}

/**
 * Terapkan status dari Midtrans ke database. Idempoten: aman dipanggil berulang
 * (webhook bisa dikirim lebih dari sekali, dan sync manual bisa berjalan bersamaan).
 */
async function terapkanStatusMidtrans(payment, trx) {
  const ts = trx.transaction_status;
  const fraud = trx.fraud_status;
  const sudahLunas = payment.status_bayar === 'paid';
  const orderCocok = trx.order_id === payment.midtrans_order_id;

  const base = {
    midtrans_status: ts,
    midtrans_transaction_id: trx.transaction_id || payment.midtrans_transaction_id
  };

  const lunas = ts === 'settlement' || (ts === 'capture' && fraud === 'accept');
  const refund = ['refund', 'partial_refund', 'chargeback', 'partial_chargeback'].includes(ts);
  const gagal = ['deny', 'cancel', 'expire', 'failure'].includes(ts);

  if (lunas) {
    if (sudahLunas) return { payment, berubah: false };
    const now = new Date();
    const { data: updated, error } = await supabase
      .from('payments')
      .update({
        ...base,
        status_bayar: 'paid',
        waktu_pembayaran: now.toISOString(),
        metode_bayar: trx.payment_type || payment.metode_bayar
      })
      .eq('id', payment.id)
      .neq('status_bayar', 'paid') // cegah balapan: hanya satu proses yang menang
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!updated) return { payment, berubah: false };

    // Masa berlaku dihitung dari tanggal bayar. Jika member masih punya paket aktif lain,
    // paket ini dimulai sehari setelah paket tersebut berakhir (perpanjangan).
    const durasi = payment.memberships?.membership_plans?.durasi_hari || 0;
    const hariIni = keTanggal(now);
    const { data: lain } = await supabase
      .from('memberships')
      .select('tanggal_berakhir')
      .eq('user_id', payment.memberships.user_id)
      .eq('status_membership', 'aktif')
      .neq('id', payment.membership_id)
      .gte('tanggal_berakhir', hariIni)
      .order('tanggal_berakhir', { ascending: false })
      .limit(1);
    const mulai = lain && lain.length ? tambahHari(lain[0].tanggal_berakhir, 1) : hariIni;
    const akhir = tambahHari(mulai, durasi);
    await supabase
      .from('memberships')
      .update({ status_membership: 'aktif', tanggal_mulai: mulai, tanggal_berakhir: akhir })
      .eq('id', payment.membership_id);
    return { payment: updated, berubah: true };
  }

  if (refund) {
    const { data: updated } = await supabase
      .from('payments')
      .update({ ...base, status_bayar: 'refund' })
      .eq('id', payment.id)
      .select()
      .single();
    await supabase.from('memberships').update({ status_membership: 'dibekukan' }).eq('id', payment.membership_id);
    return { payment: updated, berubah: true };
  }

  // Event dari order lama / pembayaran yang sudah lunas tidak boleh menurunkan status
  if (sudahLunas || !orderCocok) return { payment, berubah: false };

  if (gagal) {
    // Token tidak bisa dipakai lagi; hapus agar percobaan berikutnya membuat order baru
    const { data: updated } = await supabase
      .from('payments')
      .update({ ...base, snap_token: null, snap_redirect_url: null })
      .eq('id', payment.id)
      .select()
      .single();
    return { payment: updated, berubah: true };
  }

  // pending / capture+challenge: simpan saja statusnya
  const { data: updated } = await supabase.from('payments').update(base).eq('id', payment.id).select().single();
  return { payment: updated, berubah: true };
}

// POST /member/payments/snap-token  { payment_id }
exports.createSnapToken = async (req, res) => {
  try {
    const payment = await ambilPayment(req.body.payment_id);
    if (!payment) return res.status(404).json({ message: 'Data pembayaran tidak ditemukan.' });
    if (payment.memberships.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Tidak memiliki akses ke pembayaran ini.' });
    }
    if (payment.status_bayar === 'paid') {
      return res.status(400).json({ message: 'Pembayaran ini sudah lunas.' });
    }
    if (payment.status_bayar === 'refund') {
      return res.status(400).json({ message: 'Pembayaran ini sudah direfund.' });
    }

    const respons = (token, redirect_url) => ({
      token,
      redirect_url,
      client_key: midtrans.clientKey(),
      snap_js_url: midtrans.SNAP_JS_URL
    });

    // Pakai ulang token yang masih berlaku agar tidak ada banyak order untuk satu tagihan
    if (payment.snap_token) {
      return res.json(respons(payment.snap_token, payment.snap_redirect_url));
    }

    const plan = payment.memberships.membership_plans;
    const user = payment.memberships.users;
    const orderId = buatOrderId(payment.id);
    const harga = Math.round(Number(payment.nominal));
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

    const snap = await midtrans.createSnapTransaction({
      transaction_details: { order_id: orderId, gross_amount: harga },
      item_details: [{ id: `PLAN-${plan.id}`, price: harga, quantity: 1, name: String(plan.nama_paket).slice(0, 50) }],
      customer_details: { first_name: user.nama, phone: user.no_hp || undefined },
      callbacks: { finish: `${frontendUrl}/member` },
      expiry: { unit: 'hours', duration: 24 }
    });

    await supabase
      .from('payments')
      .update({
        midtrans_order_id: orderId,
        snap_token: snap.token,
        snap_redirect_url: snap.redirect_url,
        midtrans_status: 'pending'
      })
      .eq('id', payment.id);

    res.json(respons(snap.token, snap.redirect_url));
  } catch (err) {
    console.error('[midtrans] createSnapToken:', err.message);
    res.status(err.status === 401 ? 502 : 500).json({ message: 'Gagal membuat transaksi pembayaran: ' + err.message });
  }
};

// POST /payments/midtrans/notification  (PUBLIK - dipanggil server Midtrans)
exports.handleNotification = async (req, res) => {
  try {
    const n = req.body || {};

    if (!midtrans.isValidSignature(n)) {
      console.warn('[midtrans] signature tidak valid untuk order', n.order_id);
      return res.status(403).json({ message: 'Signature tidak valid.' });
    }

    const paymentId = paymentIdDariOrderId(n.order_id);
    if (!paymentId) return res.status(200).json({ message: 'Order bukan milik FitArea, diabaikan.' });

    const payment = await ambilPayment(paymentId);
    if (!payment) return res.status(200).json({ message: 'Pembayaran tidak ditemukan, diabaikan.' });

    // Nominal harus sama dengan tagihan
    if (Math.round(Number(n.gross_amount)) !== Math.round(Number(payment.nominal))) {
      console.warn('[midtrans] nominal tidak cocok untuk order', n.order_id);
      return res.status(400).json({ message: 'Nominal tidak cocok.' });
    }

    // Konfirmasi ulang ke Midtrans, jangan hanya percaya isi body
    const trx = await midtrans.getTransactionStatus(n.order_id);
    await terapkanStatusMidtrans(payment, trx);

    res.json({ message: 'OK' });
  } catch (err) {
    console.error('[midtrans] notification:', err.message);
    // 500 membuat Midtrans mengirim ulang notifikasi
    res.status(500).json({ message: 'Gagal memproses notifikasi.' });
  }
};

// POST /member/payments/sync  { payment_id }
// Dipanggil frontend setelah popup Snap ditutup; berguna saat webhook belum bisa menjangkau server (localhost).
exports.syncPayment = async (req, res) => {
  try {
    const payment = await ambilPayment(req.body.payment_id);
    if (!payment) return res.status(404).json({ message: 'Data pembayaran tidak ditemukan.' });
    if (payment.memberships.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Tidak memiliki akses ke pembayaran ini.' });
    }
    if (!payment.midtrans_order_id) {
      return res.json({ message: 'Belum ada transaksi untuk tagihan ini.', payment });
    }

    let trx;
    try {
      trx = await midtrans.getTransactionStatus(payment.midtrans_order_id);
    } catch (err) {
      if (err.status === 404) return res.json({ message: 'Transaksi belum dibayar.', payment });
      throw err;
    }
    // Midtrans membalas 200 dengan status_code 404 bila order belum dibuat di sisi mereka
    if (trx.status_code === '404') return res.json({ message: 'Transaksi belum dibayar.', payment });

    const { payment: terbaru } = await terapkanStatusMidtrans(payment, trx);
    const pesan = terbaru.status_bayar === 'paid'
      ? `Pembayaran berhasil! Paket ${payment.memberships?.membership_plans?.nama_paket || ''} sudah aktif.`.replace('  ', ' ')
      : trx.transaction_status === 'pending'
        ? 'Pembayaran belum diselesaikan.'
        : 'Status pembayaran: ' + trx.transaction_status;
    res.json({ message: pesan, payment: terbaru });
  } catch (err) {
    console.error('[midtrans] sync:', err.message);
    res.status(500).json({ message: 'Gagal memeriksa status pembayaran: ' + err.message });
  }
};