'use strict';
const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.use(authenticate, authorize('admin', 'owner'));

router.get('/dashboard', reportController.getDashboardStats);
router.get('/revenue', reportController.getRevenueReport);
router.get('/appointments', reportController.getAppointmentStats);
router.get('/top-doctors', reportController.getTopDoctors);

module.exports = router;
