'use strict';
const express = require('express');
const router = express.Router();
const atomic = require('../middlewares/atomic.middleware');
const medicalRecordController = require('../controllers/medicalRecord.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/', authorize('admin', 'dentist', 'nurse'), medicalRecordController.getAllMedicalRecords);
router.get('/patient/:patientId', authorize('admin', 'dentist', 'nurse', 'patient', 'customer'), medicalRecordController.getPatientRecords);
router.get('/:id', authorize('admin', 'dentist', 'nurse', 'patient', 'customer'), medicalRecordController.getMedicalRecordById);
router.post('/', authorize('admin', 'dentist'), atomic(medicalRecordController.createMedicalRecord));
router.put('/:id', authorize('admin', 'dentist'), atomic(medicalRecordController.updateMedicalRecord));

module.exports = router;
