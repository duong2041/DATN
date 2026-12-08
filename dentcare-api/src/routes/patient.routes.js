'use strict';
const express = require('express');
const router = express.Router();
const patientController = require('../controllers/patient.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/', authorize('admin', 'receptionist', 'dentist', 'nurse', 'hr_manager', 'cashier'), patientController.getPatients);
router.get('/:id', authorize('admin', 'receptionist', 'dentist', 'nurse'), patientController.getPatientById);
router.post('/', authorize('admin', 'receptionist'), patientController.createPatient);
router.put('/:id', authorize('admin', 'receptionist', 'dentist'), patientController.updatePatient);

module.exports = router;
