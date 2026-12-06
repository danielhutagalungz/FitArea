const crypto = require('crypto');
require('dotenv').config();

const isProduction = String(process.env.MIDTRANS_IS_PRODUCTION).toLowerCase() === 'true';

const SNAP_BASE = isProduction
  ? 'https://app.midtrans.com/snap/v1'
  : 'https://app.sandbox.midtrans.com/snap/v1';
const API_BASE = isProduction
  ? 'https://api.midtrans.com/v2'
  : 'https://api.sandbox.midtrans.com/v2';

const SNAP_JS_URL = isProduction
  ? 'https://app.midtrans.com/snap/snap.js'
  : 'https://app.sandbox.midtrans.com/snap/snap.js';

function serverKey() {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new Error('MIDTRANS_SERVER_KEY belum diisi di backend/.env');
  return key;
}

function authHeader() {
  return 'Basic ' + Buffer.from(serverKey() + ':').toString('base64');
}

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: authHeader(),
      ...(options.headers || {})
    }
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (body.error_messages && body.error_messages.join(', ')) || body.status_message || `Midtrans error ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

// Membuat transaksi Snap -> { token, redirect_url }
const createSnapTransaction = (payload) =>
  request(`${SNAP_BASE}/transactions`, { method: 'POST', body: JSON.stringify(payload) });

// Status transaksi langsung dari Midtrans (sumber kebenaran)
const getTransactionStatus = (orderId) =>
  request(`${API_BASE}/${encodeURIComponent(orderId)}/status`, { method: 'GET' });

// SHA512(order_id + status_code + gross_amount + ServerKey)
function isValidSignature({ order_id, status_code, gross_amount, signature_key }) {
  if (!order_id || !status_code || !gross_amount || !signature_key) return false;
  const expected = crypto
    .createHash('sha512')
    .update(`${order_id}${status_code}${gross_amount}${serverKey()}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature_key));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = {
  isProduction,
  SNAP_JS_URL,
  clientKey: () => process.env.MIDTRANS_CLIENT_KEY || '',
  createSnapTransaction,
  getTransactionStatus,
  isValidSignature
};