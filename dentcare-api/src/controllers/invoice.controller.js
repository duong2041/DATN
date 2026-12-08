const access=require('../services/rbac.service');
'use strict';
const { Invoice, InvoiceItem, Patient, MedicalRecord, Notification } = require('../models');
const { successResponse, errorResponse, generateTimestampCode } = require('../utils/helpers');
const { Op } = require('sequelize');
const { SIMULATION_PREFIX, simulationEnabled, billingWorkflowEnabled } = require('../utils/invoice-payment');

const invoiceIncludes = [
  {association:'appointment',attributes:['id','appointment_date'],include:[{association:'dentist',attributes:['id','full_name']}]},
  { association: 'patient', attributes: ['id', 'full_name', 'phone', 'patient_code'] },
  { association: 'cashier', attributes: ['id', 'full_name'] },
  {
    association: 'items',
    include: [
      { association: 'service', attributes: ['id', 'name'] },
      { association: 'medicine', attributes: ['id', 'name', 'unit'] },
    ],
  },
];

/**
 * GET /api/invoices
 */
const getInvoices = async (req, res) => {
  try {
    const { page = 1, limit = 10, payment_status, start_date, end_date } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    if (!(req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','cashier','owner'].includes(r)))) {
      const ownPatient = await Patient.findOne({ where: { user_id: req.user.id } });
      where.patient_id = ownPatient?.id || -1;
    }
    if (payment_status) where.payment_status = payment_status==='outstanding' ? {[Op.in]:['unpaid','partial']} : payment_status;
    if(req.query.search) {
      const match={ [Op.like]:'%'+req.query.search+'%' };
      where[Op.or]=[{invoice_code:match},{'$patient.full_name$':match},{'$patient.phone$':match},{'$patient.patient_code$':match}];
    }
    if (start_date || end_date) {
      where[req.query.date_field==='payment_date'?'payment_date':'created_at'] = {
        ...(start_date?{[Op.gte]:new Date(start_date+'T00:00:00+07:00')}:{}),
        ...(end_date?{[Op.lte]:new Date(end_date+'T23:59:59.999+07:00')}:{}),
      };
    }

    const { rows, count } = await Invoice.findAndCountAll({
      where,
      subQuery:false,
      include: invoiceIncludes.map(i=>i.association==='items'?{...i,separate:true}:i),
      limit: parseInt(limit),
      offset,
      order: [['created_at', 'DESC']],
      distinct: true,
    });

    return successResponse(res, rows, 'OK', 200, {
      total: count, page: parseInt(page), limit: parseInt(limit),
      totalPages: Math.ceil(count / parseInt(limit)),
    });
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, error.status || (['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500));
  }
};

/**
 * GET /api/invoices/:id
 */
const getInvoiceById = async (req, res) => {
  try {
    const invoice = await Invoice.findByPk(req.params.id, { include: invoiceIncludes });
    if (!invoice) return errorResponse(res, 'Không tìm thấy hóa đơn', 404);
    if (!(req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','cashier','owner'].includes(r)))) {
      const patient = await Patient.findByPk(invoice.patient_id);
      if (patient?.user_id !== req.user.id) return errorResponse(res, 'Không có quyền truy cập hóa đơn', 403);
    }
    if (billingWorkflowEnabled()) return successResponse(res,{...invoice.toJSON(),transaction:await require('../services/payment-workflow.service').receipt(invoice)});
    return successResponse(res, invoice);
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, error.status || (['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500));
  }
};

/**
 * POST /api/invoices
 * Tạo hóa đơn từ phiếu điều trị
 */
const createInvoice = async (req, res) => {
  try {
    const { patient_id, medical_record_id, appointment_id:requestedAppointmentId, items = [], discount_amount = 0, notes } = req.body;
    const appointment_id=requestedAppointmentId;
    if(medical_record_id||appointment_id){
      const linked=medical_record_id?await MedicalRecord.findByPk(medical_record_id,{transaction:req.transaction}):await MedicalRecord.findOne({where:{appointment_id},transaction:req.transaction});
      if(!linked)return errorResponse(res,'Chưa có bệnh án cho lượt khám',400);
      const invoice=await require('../services/post-visit.service').createInvoice(req,linked.id,req.transaction);
      const created=await Invoice.findByPk(invoice.id,{include:invoiceIncludes,transaction:req.transaction});
      return successResponse(res,created,'Tạo hóa đơn từ điều trị thành công',201);
    }
    let subtotal = 0;
    items.forEach((item) => {
      subtotal += Math.round(item.unit_price * item.quantity * (1 - (item.discount_percent || 0) / 100) * 100) / 100;
    });

    const total_amount = subtotal - parseFloat(discount_amount);

    const invoice = await Invoice.create({
      invoice_code: generateTimestampCode('HD'),
      patient_id,
      medical_record_id,
      appointment_id,
      cashier_id: req.user.id,
      subtotal,
      discount_amount,
      total_amount,
      payment_status: 'unpaid',
      notes,
    }, { transaction: req.transaction });

    // Tạo các dòng hóa đơn
    if (items.length > 0) {
      const itemData = items.map((item) => ({
        invoice_id: invoice.id,
        service_id: item.service_id || null,
        medicine_id: item.medicine_id || null,
        description: item.description || item.name || item.item_name || 'Dịch vụ / Thuốc',
        quantity: item.quantity || 1,
        unit_price: item.unit_price || 0,
        discount_percent: item.discount_percent || 0,
        total_price: (item.unit_price || 0) * (item.quantity || 1) * (1 - (item.discount_percent || 0) / 100),
      }));
      await InvoiceItem.bulkCreate(itemData, { transaction: req.transaction, validate: true });
    }

    const created = await Invoice.findByPk(invoice.id, { include: invoiceIncludes, transaction: req.transaction });
    return successResponse(res, created, 'Tạo hóa đơn thành công', 201);
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, error.status || (['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500));
  }
};

/**
 * PUT /api/invoices/:id/payment
 * Xử lý thanh toán
 */
const processPayment = async (req, res) => {
  try {
    if (billingWorkflowEnabled()) return errorResponse(res,'Vui lòng thanh toán qua quầy thu ngân',403);
    const { payment_method, paid_amount } = req.body;
    const invoice = await Invoice.findByPk(req.params.id, { transaction: req.transaction, lock: req.transaction.LOCK.UPDATE });
    if (!invoice) return errorResponse(res, 'Không tìm thấy hóa đơn', 404);
    const customerPayment = !(req.rbac ? access.staff(req) : req.userRoles.some(role => ['admin', 'cashier'].includes(role)));
    if (customerPayment) {
      const patient = await Patient.findByPk(invoice.patient_id, { transaction: req.transaction });
      if (patient?.user_id !== req.user.id) return errorResponse(res, 'Không có quyền thanh toán hóa đơn này', 403);
      if (!simulationEnabled()) return errorResponse(res, 'Thanh toán mô phỏng đang tắt. Vui lòng liên hệ thu ngân.', 403);
      if (req.body.simulation_confirmed !== true) return errorResponse(res, 'Vui lòng xác nhận thanh toán mô phỏng, không trừ tiền thật', 400);
      if (!['bank_transfer', 'qr_code'].includes(payment_method)) return errorResponse(res, 'Chọn chuyển khoản hoặc QR mô phỏng', 400);
    }
    if (invoice.payment_status === 'paid') return errorResponse(res, 'Hóa đơn đã được thanh toán', customerPayment ? 409 : 400);

    if (invoice.payment_status === 'refunded') return errorResponse(res, 'Hóa đơn đã hoàn tiền', 400);
    if (Number(paid_amount) > Number(invoice.total_amount) - Number(invoice.paid_amount)) return errorResponse(res, 'Số tiền vượt quá dư nợ', 400);
    const remainingCents = Math.round(Number(invoice.total_amount) * 100) - Math.round(Number(invoice.paid_amount) * 100);
    if (customerPayment && (remainingCents <= 0 || Number(paid_amount) !== remainingCents / 100)) {
      return errorResponse(res, 'Số dư đã thay đổi hoặc số tiền không đúng. Vui lòng tải lại hóa đơn.', 409);
    }
    const totalPaid = customerPayment ? Number(invoice.total_amount) : Math.round((Number(invoice.paid_amount) + Number(paid_amount)) * 100) / 100;
    const status = totalPaid >= parseFloat(invoice.total_amount) ? 'paid' : 'partial';

    await invoice.update({
      paid_amount: totalPaid,
      payment_method,
      payment_status: status,
      payment_date: new Date(),
      cashier_id: customerPayment ? null : req.user.id,
      ...(customerPayment ? { notes: SIMULATION_PREFIX + ' Thanh toán mô phỏng bởi khách hàng #' + req.user.id + ' lúc ' + new Date().toISOString() + '; không trừ tiền thật.\n' + (invoice.notes || '') } : {}),
    }, { transaction: req.transaction });
    if (customerPayment) {
      await Notification.create({ user_id: req.user.id, type: 'system', title: 'Thanh toán mô phỏng thành công', message: 'Hóa đơn ' + invoice.invoice_code + ' đã thanh toán mô phỏng; không trừ tiền thật.', reference_id: invoice.id, reference_type: 'invoice' }, { transaction: req.transaction });
    }

    return successResponse(res, invoice, `Thanh toán ${status === 'paid' ? 'hoàn tất' : 'một phần'}`);
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, error.status || (['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500));
  }
};

module.exports = { getInvoices, getInvoiceById, createInvoice, processPayment };
