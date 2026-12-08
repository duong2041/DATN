'use strict';
const express = require('express');
const router = express.Router();
const atomic = require('../middlewares/atomic.middleware');
const appointmentController = require('../controllers/appointment.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.use(authenticate);

// Lấy slot trống - tất cả user đã đăng nhập
router.get('/available-slots', appointmentController.getAvailableSlots);
router.get('/today', authorize('admin', 'receptionist', 'dentist', 'nurse', 'owner'), appointmentController.getTodayAppointments);

router.get('/', authorize('admin', 'receptionist', 'dentist', 'nurse', 'owner', 'customer', 'patient'), appointmentController.getAppointments);
router.get('/:id', appointmentController.getAppointmentById);
router.post('/', authorize('admin', 'receptionist', 'customer', 'patient'), atomic(appointmentController.createAppointment));
router.put('/:id/reschedule', atomic(require('../controllers/reschedule.controller')));
router.put('/:id/status', authorize('admin', 'receptionist', 'dentist', 'customer', 'patient'), atomic(appointmentController.updateAppointmentStatus));

module.exports = router;
