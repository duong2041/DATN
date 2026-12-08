const access=require('../services/rbac.service');
'use strict';
const { Appointment, Patient, User, Service } = require('../models');
const { clinicDate, successResponse, errorResponse, generateTimestampCode } = require('../utils/helpers');
const { sendAppointmentConfirmation } = require('../services/email.service');
const { Op } = require('sequelize');
const workflow = require('../services/appointment-workflow.service');
const { availability, validDate } = require('../services/scheduling.service');

const appointmentIncludes = [
  {
    association: 'patient',
    attributes: ['id', 'full_name', 'phone', 'email', 'patient_code'],
  },
  {
    association: 'dentist',
    attributes: ['id', 'full_name', 'avatar_url'],
    include: [{ association: 'staffProfile', attributes:['specialization_id','qualification','experience_years','bio','consultation_fee'], include: [{ association: 'specialization' }] }],
  },
  { association: 'specialization', attributes: ['id', 'name'] },
];

/**
 * GET /api/appointments
 * Lấy danh sách lịch hẹn (lễ tân, bác sĩ, admin)
 */
const getAppointments = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, dentist_id, date, start_date, end_date, sort, timeline } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    const isStaff = req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','receptionist','dentist','nurse','owner'].includes(r));
    if (!isStaff) {
      const ownPatient = await Patient.findOne({ where: { user_id: req.user.id } });
      where.patient_id = ownPatient?.id || -1;
    }
    if (status) where.status = status;
    if (dentist_id) where.dentist_id = dentist_id;
    if (date) where.appointment_date = date;
    if (start_date && end_date) {
      where.appointment_date = { [Op.between]: [start_date, end_date] };
    }

    // Bác sĩ chỉ thấy lịch của mình
    if ((req.rbac ? access.assigned(req,'appointments') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin'))) {
      where.dentist_id = req.user.id;
    }

    const chronologicalOrder = isStaff
      ? [['appointment_date', 'ASC'], ['start_time', 'ASC']]
      : [['appointment_date', 'DESC'], ['start_time', 'DESC'], ['id', 'DESC']];
    const { rows, count } = await Appointment.findAndCountAll({
      where,
      include: appointmentIncludes,
      limit: parseInt(limit),
      offset,
      order: sort === 'newest'
        ? [['created_at', 'DESC'], ['id', 'DESC']]
        : chronologicalOrder,
      distinct: true,
    });

    return successResponse(res, timeline === '1' ? await workflow.histories(rows) : rows, 'OK', 200, {
      total: count, page: parseInt(page), limit: parseInt(limit),
      totalPages: Math.ceil(count / parseInt(limit)),
    });
  } catch (error) {
    if(error.status)return errorResponse(res,error.message,error.status);
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

/**
 * GET /api/appointments/:id
 */
const getAppointmentById = async (req, res) => {
  try {
    const appointment = await Appointment.findByPk(req.params.id, { include: appointmentIncludes });
    if (!appointment) return errorResponse(res, 'Không tìm thấy lịch hẹn', 404);
    if(req.rbac?.staff && access.assigned(req,'appointments') && appointment.dentist_id!==req.user.id)return errorResponse(res,'Không có quyền truy cập lịch hẹn',403);
    if (!(req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','receptionist','nurse','owner'].includes(r)))) {
      if (req.userRoles.includes('dentist')) { if (appointment.dentist_id !== req.user.id) return errorResponse(res, 'Không có quyền truy cập lịch hẹn', 403); }
      else { const patient = await Patient.findByPk(appointment.patient_id); if (patient?.user_id !== req.user.id) return errorResponse(res, 'Không có quyền truy cập lịch hẹn', 403); }
    }
    return successResponse(res, (await workflow.histories([appointment]))[0]);
  } catch (error) {
    if(error.status)return errorResponse(res,error.message,error.status);
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

/**
 * POST /api/appointments
 * Tạo lịch hẹn mới
 */
const createAppointment = async (req, res) => {
  try {
    const { patient_id, dentist_id, appointment_date, start_time, notes, type, service_id } = req.body;
    let { specialization_id, reason } = req.body;
    const customerRequest = !(req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','receptionist'].includes(r)));
    if (customerRequest && new Date(appointment_date + 'T' + start_time + '+07:00') <= new Date()) return errorResponse(res, 'Vui lòng chọn thời gian trong tương lai', 400);
    if (service_id) {
      const service = await Service.findOne({ where: { id: service_id, is_active: true }, transaction: req.transaction });
      if (!service) return errorResponse(res, 'Dịch vụ không còn khả dụng', 400);
      specialization_id = service.specialization_id;
      reason = '[Dịch vụ: ' + service.name + '] ' + (reason || '');
    }

    const patient = await Patient.findByPk(patient_id, { transaction: req.transaction });
    if (!patient) return errorResponse(res, 'Không tìm thấy bệnh nhân', 404);
    if (!(req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','receptionist'].includes(r))) && patient.user_id !== req.user.id) return errorResponse(res, 'Không có quyền đặt lịch cho bệnh nhân này', 403);
    if(req.rbac?.staff && access.assigned(req,'appointments') && Number(dentist_id)!==req.user.id)return errorResponse(res,'Chỉ được đặt lịch trong phạm vi phụ trách',403);
    const dentist = await User.findByPk(dentist_id, { transaction: req.transaction, lock: req.transaction.LOCK.UPDATE });
    if (!dentist || !dentist.is_active || !(await dentist.getRoles({ transaction: req.transaction })).some(r => r.name === 'dentist')) return errorResponse(res, 'Bác sĩ không hợp lệ', 400);
    if(customerRequest&&!await require('../models').StaffProfile.findOne({where:{user_id:dentist.id,is_available_online:true},transaction:req.transaction}))return errorResponse(res,'Bác sĩ hiện không nhận đặt lịch trực tuyến',400);
    const { slots } = await availability(dentist_id, appointment_date, req.transaction, null, customerRequest ? Date.now() : -Infinity);
    const duplicate = await Appointment.findOne({ where: { patient_id, dentist_id, appointment_date, start_time, status: { [Op.in]: ['pending','confirmed','checked_in','in_progress'] } }, transaction: req.transaction });
    if (duplicate) return errorResponse(res, 'Bệnh nhân đã có lịch ở khung giờ này', 400);
    const slot = slots.find(s => s.time === start_time.slice(0, 5) && s.is_available);
    if (!slot) return errorResponse(res, 'Khung giờ không còn khả dụng hoặc ca đã đủ bệnh nhân. Vui lòng chọn giờ khác.', 400);
    const end_time = slot.end_time;

    const appointment = await Appointment.create({
      appointment_code: generateTimestampCode('APT'),
      patient_id,
      dentist_id,
      appointment_date,
      start_time,
      specialization_id,
      reason,
      notes,
      type: customerRequest ? 'online' : type || 'online',
      status: customerRequest ? 'confirmed' : 'pending',
      created_by: req.user.id,
      schedule_id: slot.schedule_id,
      end_time,
    }, { transaction: req.transaction });

    // Gửi email xác nhận

    req.transaction.afterCommit(() => {
    void (async () => {
    if (patient?.email && dentist) {
      try {
        await sendAppointmentConfirmation({
          to: patient.email,
          patientName: patient.full_name,
          doctorName: 'BS. ' + dentist.full_name,
          appointmentDate: appointment_date,
          appointmentTime: start_time,
          status: appointment.status,
        });
      } catch (e) { console.error('Email error:', e.message); }
    }

    })();
    });

    await require('../services/system.service').linkBooking(req,appointment,req.transaction);
    await require('../services/system.service').appointmentEvent(req, appointment, req.transaction, customerRequest ? 'appointment_confirmed' : 'appointment_created');
    await workflow.record(req, appointment, 'created', req.transaction);
    if (customerRequest) await workflow.record(req, appointment, 'confirm', req.transaction);

    const created = await Appointment.findByPk(appointment.id, { include: appointmentIncludes, transaction: req.transaction });
    return successResponse(res, created, 'Tạo lịch hẹn thành công', 201);
  } catch (error) {
    console.error('createAppointment error:', error);
    if(error.status)return errorResponse(res,error.message,error.status);
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

/**
 * PUT /api/appointments/:id/status
 * Cập nhật trạng thái lịch hẹn
 */
const updateAppointmentStatus = async (req, res) => {
  try {
    const { status, cancel_reason } = req.body;
    let appointment = await Appointment.findByPk(req.params.id, { transaction: req.transaction });
    if (!appointment) return errorResponse(res, 'Không tìm thấy lịch hẹn', 404);

    if ((req.rbac ? access.assigned(req,'appointments') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin')) && appointment.dentist_id !== req.user.id) return errorResponse(res, 'Không có quyền cập nhật lịch hẹn', 403);
    await User.findByPk(appointment.dentist_id, { transaction: req.transaction, lock: req.transaction.LOCK.UPDATE });
    appointment = await Appointment.findByPk(req.params.id, { transaction: req.transaction, lock: req.transaction.LOCK.UPDATE });
    if (!(req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','receptionist','dentist'].includes(r)))) {
      const owner = await Patient.findByPk(appointment.patient_id, { transaction: req.transaction });
      if (owner?.user_id !== req.user.id) return errorResponse(res, 'Không có quyền hủy lịch hẹn này', 403);
      if (status !== 'cancelled' || !['pending','confirmed'].includes(appointment.status) || new Date(appointment.appointment_date + 'T' + appointment.start_time + '+07:00') <= new Date()) return errorResponse(res, 'Chỉ có thể hủy lịch chờ xác nhận hoặc đã xác nhận chưa tới giờ khám', 400);
    }
    if (!appointment) return errorResponse(res, 'Không tìm thấy lịch hẹn', 404);
    if (access.assigned(req,'appointments') && appointment.dentist_id !== req.user.id) return errorResponse(res, 'Không có quyền cập nhật lịch hẹn', 403);
    const clinicalActor = req.userRoles.includes('dentist') && appointment.dentist_id === req.user.id;
    const frontDesk = req.userRoles.some(role => ['admin','receptionist','clinic_manager'].includes(role));
    if ((['pending','confirmed','checked_in','no_show'].includes(status) || (status === 'cancelled' && access.staff(req))) && !frontDesk) return errorResponse(res, 'Chỉ lễ tân hoặc quản trị viên được thực hiện thao tác này', 403);
    if (['accepted','in_progress'].includes(status) && !clinicalActor) return errorResponse(res, 'Chỉ bác sĩ phụ trách được tiếp nhận hoặc bắt đầu khám', 403);
    if (status === 'accepted') {
      if (appointment.status !== 'checked_in') return errorResponse(res, 'Bệnh nhân chưa có mặt trong hàng chờ', 409);
      if (!await workflow.accepted(appointment, req.transaction)) await workflow.record(req, appointment, 'accept', req.transaction);
      return successResponse(res, (await workflow.histories([appointment], req.transaction))[0]);
    }
    if (status === appointment.status && status === 'checked_in') return successResponse(res, (await workflow.histories([appointment], req.transaction))[0]);
    if (status === 'checked_in' && appointment.status !== 'confirmed' && !(appointment.status === 'pending' && appointment.type === 'walk_in')) return errorResponse(res, 'Cần xác nhận lịch trước khi check-in', 409);
    if (status === 'in_progress' && appointment.status !== 'checked_in') return errorResponse(res, 'Bệnh nhân phải check-in trước khi bắt đầu khám', 400);
    if (['pending','confirmed','cancelled','no_show'].includes(status) && ['checked_in','in_progress','completed'].includes(appointment.status)) return errorResponse(res, 'Không thể thực hiện thao tác này với lượt đã check-in hoặc đã khám', 409);
    if (['cancelled','no_show'].includes(appointment.status) && !['cancelled','no_show'].includes(status)) {
      const { slots } = await availability(appointment.dentist_id, appointment.appointment_date, req.transaction, appointment.id, -Infinity);
      if (!slots.some(s => s.is_available && s.time_full === appointment.start_time && (!appointment.end_time || s.end_time === appointment.end_time))) return errorResponse(res, 'Ca làm việc hoặc khung giờ không còn khả dụng, không thể khôi phục', 400);
    }
    if((req.rbac ? access.assigned(req,'appointments') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin'))){
      const transitions={pending:['confirmed','checked_in','no_show'],confirmed:['checked_in','no_show'],checked_in:['in_progress','no_show'],in_progress:['completed']};
      if(status!==appointment.status&&!transitions[appointment.status]?.includes(status)) return errorResponse(res,'Không thể chuyển trạng thái khám này',400);
      if(status==='completed' && !await require('../models').MedicalRecord.count({where:{appointment_id:appointment.id,dentist_id:req.user.id,status:'completed'},transaction:req.transaction})) return errorResponse(res,'Vui lòng hoàn thiện bệnh án trước khi kết thúc khám',400);
    }
    if(status==='completed'){
      const record=await require('../models').MedicalRecord.findOne({where:{appointment_id:appointment.id},transaction:req.transaction});
      if(!record)return errorResponse(res,'Vui lòng hoàn thiện bệnh án trước khi kết thúc khám',400);
      await require('../services/post-visit.service').completeVisit(req,record,req.transaction);
      const updated=await Appointment.findByPk(appointment.id,{include:appointmentIncludes,transaction:req.transaction});
      return successResponse(res,updated,'Đã hoàn thành khám, chờ thu ngân lập hóa đơn');
    }
    const updateData = { status };
    if (status === 'cancelled') {
      updateData.cancel_reason = cancel_reason;
      updateData.cancelled_by = req.user.id;
    }

    const previousStatus=appointment.status;
    if (status === 'in_progress' && !await workflow.accepted(appointment, req.transaction)) await workflow.record(req, appointment, 'accept', req.transaction);
    await appointment.update(updateData, { transaction: req.transaction });
    if(previousStatus!==status)await require('../services/system.service').appointmentEvent(req,appointment,req.transaction,status==='cancelled'?'appointment_cancelled':status==='confirmed'?'appointment_confirmed':'appointment_changed');
    if (previousStatus !== status && workflow.actions[status]) await workflow.record(req, appointment, workflow.actions[status], req.transaction);
    const updated = await Appointment.findByPk(appointment.id, { include: appointmentIncludes, transaction: req.transaction });
    return successResponse(res, (await workflow.histories([updated], req.transaction))[0], 'Cập nhật trạng thái thành công');
  } catch (error) {
    if(error.status)return errorResponse(res,error.message,error.status);
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

/**
 * GET /api/appointments/available-slots
 * Lấy slot giờ trống của bác sĩ trong ngày
 */
const getAvailableSlots = async (req, res) => {
  try {
    const { dentist_id, date } = req.query;
    if (!dentist_id || !date) return errorResponse(res, 'dentist_id và date là bắt buộc', 400);

    if (!validDate(date)) return errorResponse(res, 'Ngày khám không hợp lệ', 400);
    const dentist = await User.findByPk(dentist_id, { include: [{ association: 'roles' }] });
    if (!dentist?.is_active || !dentist.roles.some(r => r.name === 'dentist')) return errorResponse(res, 'Bác sĩ không khả dụng', 400);
    const { schedules, slots } = await availability(dentist_id, date);
    const reason = !schedules.length ? 'no_schedule' : slots.some(s => s.is_available) ? null : slots.length && slots.every(s => s.unavailable_reason === 'past') ? 'past' : 'full';
    return successResponse(res, slots, 'OK', 200, { reason, dentist_id: Number(dentist_id), date });
  } catch (error) {
    if(error.status)return errorResponse(res,error.message,error.status);
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

/**
 * GET /api/appointments/today
 * Danh sách bệnh nhân khám hôm nay
 */
const getTodayAppointments = async (req, res) => {
  try {
    const today = clinicDate();
    const where = { appointment_date: today };

    if ((req.rbac ? access.assigned(req,'appointments') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin'))) {
      where.dentist_id = req.user.id;
    }

    const appointments = await Appointment.findAll({
      where,
      include: appointmentIncludes,
      order: [['start_time', 'ASC']],
    });

    return successResponse(res, appointments);
  } catch (error) {
    if(error.status)return errorResponse(res,error.message,error.status);
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

module.exports = { getAppointments, getAppointmentById, createAppointment, updateAppointmentStatus, getAvailableSlots, getTodayAppointments };
