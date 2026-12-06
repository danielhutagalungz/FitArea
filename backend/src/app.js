const express = require('express');
const cors = require('cors');
require('dotenv').config();

const apiRoutes = require('./routes/api');

const app = express();

// CORS: hanya frontend yang diizinkan. FRONTEND_URL boleh berisi beberapa alamat dipisah koma
// (mis. domain produksi + domain preview). Request tanpa header Origin (webhook Midtrans,
// curl, health check) tetap lolos karena bukan request dari browser.
const dariEnv = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);
const diizinkan = new Set(dariEnv);
if (!process.env.VERCEL) {
  // Development lokal
  ['http://localhost:5173', 'http://127.0.0.1:5173'].forEach((u) => diizinkan.add(u));
}

app.use(cors({
  origin(origin, cb) {
    if (!origin || diizinkan.has(origin)) return cb(null, true);
    return cb(null, false);
  }
}));
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'OK', service: 'Gym Management System API' });
});

app.use('/api', apiRoutes);

// Di Vercel, app dijalankan sebagai serverless function (lihat api/index.js), jadi tidak boleh listen sendiri.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server backend berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
