'use strict';

const { Op } = require('sequelize');
const { Invoice, Notification, User } = require('../models');
const { Audit } = require('../models/System');
const { audit } = require('./system.service');
const access = require('./rbac.service');
const { billingWorkflowEnabled } = require('../utils/invoice-payment');

const actions = {
  confirmed: 'confirm',
  checked_in: 'check_in',
  accepted: 'accept',
  in_progress: 'start',
  cancelled: 'cancel',
  no_show: 'no_show',
  completed: 'complete',
  paid: 'settle',
};
const messages = {
  created: ['Lịch hẹn trực tuyến mới', 'Có lịch mới đang chờ xác nhận.'],
  confirm: ['Lịch hẹn đã xác nhận', 'Có lịch khám đã được xác nhận.'],
  check_in: ['Bệnh nhân đã đến', 'Có bệnh nhân mới trong hàng chờ khám.'],
};

async function notify(appointment, action, userId, transaction) {
  const [title, message] = messages[action];
  await Notification.findOrCreate({
    where: { dedupe_key: ['appointment-workflow', appointment.id, action, userId].join(':') },
    defaults: { user_id: userId, type: 'system', title, message: message + ' ' + appointment.appointment_code,
      reference_type: 'appointment', reference_id: appointment.id },
    transaction,
  });
}

async function record(req, appointment, action, transaction) {
  await audit(req, 'workflow.' + action, 'appointment', appointment.id, null, transaction);
  if (action === 'created' && appointment.type === 'online') {
    const staff = await User.findAll({
      attributes: ['id'], where: { is_active: true },
      include: [{ association: 'roles', attributes: ['name'], through: { attributes: [] }, where: { name: ['admin','receptionist','clinic_manager'] } }],
      transaction,
    });
    for (const user of staff) {
      const permissions = access.enabled() ? await access.load(user.id, transaction) : null;
      if (!permissions || user.roles.some(role => role.name === 'admin') || (permissions.permissions.includes('appointments.view') && permissions.scopes['appointments.view'] !== 'assigned')) {
        await notify(appointment, action, user.id, transaction);
      }
    }
  }
  if (action === 'confirm' || action === 'check_in') {
    const permissions = access.enabled() ? await access.load(appointment.dentist_id, transaction) : null;
    if (!permissions || permissions.permissions.includes('appointments.view')) {
      await notify(appointment, action, appointment.dentist_id, transaction);
    }
  }
}

async function histories(appointments, transaction) {
  if (!appointments.length) return [];
  const rows = await Audit.findAll({
    where: { target_type: 'appointment', target_id: appointments.map(a => a.id),
      action: { [Op.in]: Object.values(actions).map(action => 'workflow.' + action) } },
    order: [['id', 'ASC']], transaction,
  });
  const history = new Map();
  for (const row of rows) {
    if (!history.has(row.target_id)) history.set(row.target_id, []);
    history.get(row.target_id).push({ event: row.action.slice(9), at: row.createdAt });
  }
  const billing = billingWorkflowEnabled();
  const relatedIds = appointments.filter(row => row.status === 'completed').map(row => row.id);
  const invoices = billing && relatedIds.length ? await Invoice.findAll({
    where:{appointment_id:relatedIds}, attributes:['appointment_id','payment_status'], order:[['id','ASC']],transaction,
  }) : [];
  const paymentStatus = new Map(invoices.map(invoice=>[invoice.appointment_id,invoice.payment_status]));
  return appointments.map(appointment => {
    const data = appointment.toJSON();
    const events = history.get(appointment.id) || [];
    const payment=paymentStatus.get(appointment.id);
    const visitStatus = appointment.status !== 'completed' ? appointment.status : payment==='paid' ? 'completed' : ['unpaid','partial'].includes(payment) ? 'awaiting_payment' : 'exam_completed';
    return { ...data, ...(billing?{visit_status:visitStatus}:{}), timeline: [{ event: 'created', at: appointment.createdAt }, ...events] };
  });
}

async function accepted(appointment, transaction) {
  return !!await Audit.findOne({ attributes: ['id'], where: {
    target_type: 'appointment', target_id: appointment.id, action: 'workflow.accept',
  }, transaction });
}

module.exports = { actions, record, histories, accepted };
