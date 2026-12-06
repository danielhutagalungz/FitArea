const supabase = require('../config/supabase');

exports.getPublicOverview = async (req, res) => {
  try {
    const [plansRes, trainersRes, sessionsRes, reviewsRes] = await Promise.all([
      supabase.from('membership_plans').select('*').order('harga', { ascending: true }),
      supabase.from('trainers').select('*, users(nama, no_hp)'),
      supabase
        .from('class_sessions')
        .select('*, classes(nama_kelas, kategori_kelas, level, trainers(users(nama)))')
        .gte('tanggal', new Date().toISOString().split('T')[0])
        .order('tanggal', { ascending: true }),
      supabase
        .from('reviews')
        .select('*, users(nama), classes(nama_kelas)')
        .order('created_at', { ascending: false })
        .limit(6)
    ]);

    if (plansRes.error) throw plansRes.error;
    if (trainersRes.error) throw trainersRes.error;
    if (sessionsRes.error) throw sessionsRes.error;

    res.json({
      plans: plansRes.data,
      trainers: trainersRes.data,
      sessions: sessionsRes.data,
      reviews: reviewsRes.data || []
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};