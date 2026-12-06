const express = require('express');
const router = express.Router();

const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const paymentCtrl = require('../controllers/paymentController');
const authCtrl = require('../controllers/authController');
const publicCtrl = require('../controllers/publicController');
const memberCtrl = require('../controllers/memberController');
const trainerCtrl = require('../controllers/trainerController');
const adminCtrl = require('../controllers/adminController');

// === RUTE PUBLIK (TANPA LOGIN) ===
router.post('/auth/register', authCtrl.register);
router.post('/auth/login', authCtrl.login);
router.get('/public/overview', publicCtrl.getPublicOverview);

// === RUTE TERAUTENTIKASI ===
router.get('/auth/me', authenticateToken, authCtrl.getMe);
// Webhook Midtrans: dipanggil server Midtrans, diamankan lewat verifikasi signature (bukan JWT)
router.post('/payments/midtrans/notification', paymentCtrl.handleNotification);
router.post('/auth/forgot-password', authCtrl.forgotPassword);
// Ganti password: admin langsung berubah; member & trainer membuat permintaan yang harus disetujui admin
router.post('/auth/change-password', authenticateToken, authCtrl.changePassword);
router.get('/auth/password-requests', authenticateToken, authCtrl.myPasswordRequests);
router.delete('/auth/password-requests/:id', authenticateToken, authCtrl.cancelPasswordRequest);

// === RUTE MEMBER ===
router.get('/member/dashboard', authenticateToken, authorizeRoles('member'), memberCtrl.getMemberDashboard);
router.post('/member/memberships', authenticateToken, authorizeRoles('member'), memberCtrl.buyMembership);
router.post('/member/payments/snap-token', authenticateToken, authorizeRoles('member'), paymentCtrl.createSnapToken);
router.post('/member/payments/sync', authenticateToken, authorizeRoles('member'), paymentCtrl.syncPayment);
// Pelunasan manual (mis. bayar tunai di kasir) hanya untuk admin. Member TIDAK boleh melunasi sendiri.
router.post('/member/payments/pay', authenticateToken, authorizeRoles('admin'), memberCtrl.payMembership);
router.post('/member/bookings', authenticateToken, authorizeRoles('member'), memberCtrl.bookClass);
router.patch('/member/bookings/:bookingId/cancel', authenticateToken, authorizeRoles('member'), memberCtrl.cancelBooking);
router.post('/member/attendance/checkin', authenticateToken, authorizeRoles('member'), memberCtrl.checkIn);
router.post('/member/attendance/checkout', authenticateToken, authorizeRoles('member'), memberCtrl.checkOut);
router.post('/member/reviews', authenticateToken, authorizeRoles('member'), memberCtrl.createReview);

// === RUTE TRAINER ===
router.get('/trainer/schedule', authenticateToken, authorizeRoles('trainer'), trainerCtrl.getTrainerSchedule);
router.patch('/trainer/bookings/:bookingId', authenticateToken, authorizeRoles('trainer'), trainerCtrl.updateParticipantStatus);
// Kelas & jadwal dikelola oleh trainer (bukan admin)
router.post('/trainer/classes', authenticateToken, authorizeRoles('trainer'), trainerCtrl.createClass);
router.put('/trainer/classes/:id', authenticateToken, authorizeRoles('trainer'), trainerCtrl.updateClass);
router.delete('/trainer/classes/:id', authenticateToken, authorizeRoles('trainer'), trainerCtrl.deleteClass);
router.post('/trainer/sessions', authenticateToken, authorizeRoles('trainer'), trainerCtrl.createSession);
router.put('/trainer/sessions/:id', authenticateToken, authorizeRoles('trainer'), trainerCtrl.updateSession);
router.delete('/trainer/sessions/:id', authenticateToken, authorizeRoles('trainer'), trainerCtrl.deleteSession);

// === RUTE ADMIN ===
router.get('/admin/reports', authenticateToken, authorizeRoles('admin'), adminCtrl.getDashboardReport);
router.get('/admin/users', authenticateToken, authorizeRoles('admin'), adminCtrl.getAllUsers);
router.post('/admin/trainers', authenticateToken, authorizeRoles('admin'), adminCtrl.createTrainerAccount);
router.post('/admin/plans', authenticateToken, authorizeRoles('admin'), adminCtrl.createPlan);
router.put('/admin/plans/:id', authenticateToken, authorizeRoles('admin'), adminCtrl.updatePlan);
router.delete('/admin/plans/:id', authenticateToken, authorizeRoles('admin'), adminCtrl.deletePlan);
router.get('/admin/classes', authenticateToken, authorizeRoles('admin'), adminCtrl.getAllClasses);
router.get('/admin/payments', authenticateToken, authorizeRoles('admin'), adminCtrl.getAllPayments);
router.get('/admin/password-requests', authenticateToken, authorizeRoles('admin'), adminCtrl.getPasswordRequests);
router.patch('/admin/password-requests/:id', authenticateToken, authorizeRoles('admin'), adminCtrl.decidePasswordRequest);
router.patch('/admin/payments/:id', authenticateToken, authorizeRoles('admin'), adminCtrl.updatePaymentStatus);

module.exports = router;