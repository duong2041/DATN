'use strict';
const express = require('express');
const router = express.Router();
const atomic = require('../middlewares/atomic.middleware');
const invoiceController = require('../controllers/invoice.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/', authorize('admin', 'cashier', 'owner', 'customer', 'patient'), invoiceController.getInvoices);
router.get('/:id', authorize('admin', 'cashier', 'owner', 'patient', 'customer'), invoiceController.getInvoiceById);
router.post('/', authorize('admin', 'cashier'), atomic(invoiceController.createInvoice));
router.put('/:id/payment', authorize('admin', 'cashier', 'customer', 'patient'), atomic(invoiceController.processPayment));

module.exports = router;
