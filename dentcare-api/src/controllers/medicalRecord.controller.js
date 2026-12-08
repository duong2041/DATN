const access=require('../services/rbac.service');
'use strict';
const { MedicalRecord, Patient, User, Appointment } = require('../models');
const { clinicDate, successResponse, errorResponse, generateTimestampCode } = require('../utils/helpers');
const { Op } = require('sequelize');
const { audit } = require('../services/system.service');
const workflow = require('../services/appointment-workflow.service');

/**
 * GET /api/medical-records
 * Lấy danh sách tất cả hồ sơ bệnh án
 */
const getAllMedicalRecords = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};
    if (status) where.status = status;
    if(req.query.patient_id){const id=Number(req.query.patient_id);if(!Number.isSafeInteger(id)||id<1)return errorResponse(res,'Bệnh nhân không hợp lệ',400);where.patient_id=id;}
    if(req.query.appointment_id)where.appointment_id=req.query.appointment_id;
    if (req.userRoles && (req.rbac ? access.assigned(req,'medical_records') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin'))) {
      where.dentist_id = req.user.id;
    }

    const { rows: records, count: total } = await MedicalRecord.findAndCountAll({
      where,
      include: [
        {
          association: 'patient',
          attributes: ['id', 'patient_code', 'full_name', 'phone'],
          ...(search ? {
            where: {
              [Op.or]: [
                { full_name: { [Op.like]: `%${search}%` } },
                { patient_code: { [Op.like]: `%${search}%` } },
                { phone: { [Op.like]: `%${search}%` } },
              ],
            },
          } : {}),
        },
        { association: 'dentist', attributes: ['id', 'full_name'] },
        { association: 'treatments', include: [{ association: 'service' }] },
      ],
      limit: parseInt(limit),
      offset,
      order: [['visit_date', 'DESC'], ['created_at', 'DESC'], ['id', 'DESC']],
      distinct: true,
    });

    return successResponse(res, records, 'Lấy danh sách hồ sơ bệnh án thành công', 200, {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / parseInt(limit)),
    });
  } catch (error) {
    console.error('getAllMedicalRecords error:', error);
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, error.status || (['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500));
  }
};

/**
 * GET /api/medical-records/patient/:patientId
 * Lấy tất cả hồ sơ bệnh án của 1 bệnh nhân
 */
const getPatientRecords = async (req, res) => {
  try {
    const staff = req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','dentist','nurse'].includes(r));
    if (!staff) {
      const patient = await Patient.findByPk(req.params.patientId);
      if (patient?.user_id !== req.user.id) return errorResponse(res, 'Không có quyền truy cập bệnh án', 403);
    }
    const records = await MedicalRecord.findAll({
      where: { patient_id: req.params.patientId, ...(!staff ? {status:'completed'} : {}), ...((req.rbac ? access.assigned(req,'medical_records') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin')) ? { dentist_id: req.user.id } : {}) },
      include: [
        { association: 'dentist', attributes: ['id', 'full_name', 'avatar_url'] },
        { association: 'nurse', attributes: ['id', 'full_name'] },
        {
          association: 'treatments',
          include: [{ association: 'service', attributes: ['id', 'name', 'price'] }],
        },
        {
          association: 'prescriptions',
          include: [{ association: 'medicine', attributes: ['id', 'name', 'unit'] }],
        },
      ],
      order: [['visit_date', 'DESC']],
    });

    if (!staff) return successResponse(res, records.map(record => { const data=record.toJSON(); delete data.notes; return data; }));
    return successResponse(res, records);
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, error.status || (['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500));
  }
};

/**
 * GET /api/medical-records/:id
 */
const getMedicalRecordById = async (req, res) => {
  try {
    const record = await MedicalRecord.findByPk(req.params.id, {
      include: [
        { association: 'patient' },
        { association: 'dentist', attributes: ['id', 'full_name', 'avatar_url'] },
        { association: 'nurse', attributes: ['id', 'full_name'] },
        { association: 'appointment' },
        {
          association: 'treatments',
          include: [{ association: 'service' }],
        },
        {
          association: 'prescriptions',
          include: [{ association: 'medicine' }],
        },
      ],
    });

    if (!record) return errorResponse(res, 'Không tìm thấy hồ sơ bệnh án', 404);
    if (!(req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','dentist','nurse'].includes(r))) && record.patient?.user_id !== req.user.id) return errorResponse(res, 'Không có quyền truy cập bệnh án', 403);
    if ((req.rbac ? access.assigned(req,'medical_records') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin')) && record.dentist_id !== req.user.id) return errorResponse(res, 'Không có quyền truy cập bệnh án', 403);
    const data = record.toJSON();
    const staff = req.rbac ? access.staff(req) : req.userRoles.some(r => ['admin','dentist','nurse'].includes(r));
    if (!staff && record.status !== 'completed') return errorResponse(res, 'Không tìm thấy hồ sơ bệnh án', 404);
    if (!staff) delete data.notes;
    if (staff && record.appointment) { const [appointment] = await workflow.histories([record.appointment]); data.appointment=appointment; }
    return successResponse(res, data);
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, error.status || (['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500));
  }
};

/**
 * POST /api/medical-records
 * Tạo hồ sơ bệnh án mới (bác sĩ)
 */
const createMedicalRecord = async (req, res) => {
  try {
    const { patient_id, appointment_id, nurse_id, visit_date, chief_complaint,
      examination_notes, diagnosis, treatment_plan, dental_chart, blood_pressure,
      notes, follow_up_date } = req.body;

    if (!req.userRoles.includes('admin') && !appointment_id) return errorResponse(res,'Bác sĩ phải chọn lịch khám của mình',400);
    if (appointment_id) {
      const initial=await Appointment.findByPk(appointment_id,{transaction:req.transaction});
      if(initial)await User.findByPk(initial.dentist_id,{transaction:req.transaction,lock:req.transaction.LOCK.UPDATE});
      const appointment = await Appointment.findByPk(appointment_id, { transaction: req.transaction, lock:req.transaction.LOCK.UPDATE });
      if (!appointment || appointment.patient_id !== Number(patient_id) || (!req.userRoles.includes('admin') && appointment.dentist_id !== req.user.id)) return errorResponse(res, 'Lịch hẹn không phù hợp', 400);
    }
    const linkedAppointment=appointment_id?await Appointment.findByPk(appointment_id,{transaction:req.transaction}):null;
    if (appointment_id) {
      const existing = await MedicalRecord.findOne({where:{appointment_id},transaction:req.transaction});
      if (existing && req.body.complete_visit === true && linkedAppointment.status === 'completed' && existing.status === 'completed' && existing.dentist_id === req.user.id) return successResponse(res, existing, 'Lượt khám đã hoàn tất');
      if (existing || linkedAppointment.status === 'completed') return errorResponse(res,'Lịch khám đã có bệnh án hoặc đã hoàn tất',409);
    }
    if(linkedAppointment&&req.body.dentist_id&&Number(req.body.dentist_id)!==linkedAppointment.dentist_id)return errorResponse(res,'Bác sĩ bệnh án phải trùng bác sĩ của lịch khám',400);
    if(!req.userRoles.includes('admin')&&!['checked_in','in_progress','completed'].includes(linkedAppointment?.status))return errorResponse(res,'Cần tiếp nhận bệnh nhân trước khi lập bệnh án',400);
    if(req.body.status==='completed'&&(typeof diagnosis!=='string'||!diagnosis.trim()))return errorResponse(res,'Cần nhập chẩn đoán trước khi hoàn thiện bệnh án',400);
    const dentistId = req.userRoles.includes('admin') ? (req.body.dentist_id || (appointment_id ? (await Appointment.findByPk(appointment_id, { transaction: req.transaction })).dentist_id : req.user.id)) : req.user.id;
    const dentist = await User.findByPk(dentistId, { transaction: req.transaction });
    if (!dentist?.is_active || !(await dentist.getRoles({ transaction: req.transaction })).some(r => r.name === 'dentist')) return errorResponse(res, 'Vui lòng chọn bác sĩ phụ trách', 400);
    const record = await MedicalRecord.create({
      record_code: generateTimestampCode('EMR'),
      status:req.body.status||'draft',
      patient_id,
      appointment_id,
      dentist_id: dentistId,
      nurse_id,
      visit_date: visit_date || clinicDate(),
      chief_complaint,
      examination_notes,
      diagnosis,
      treatment_plan,
      dental_chart,
      blood_pressure,
      notes,
      follow_up_date,
    }, { transaction: req.transaction });

    await require('../services/clinical.service').replaceDetails(record,req.body,req.transaction);
    if(req.body.complete_visit===true)await require('../services/post-visit.service').completeVisit(req,record,req.transaction);

    const created = await MedicalRecord.findByPk(record.id, {
      transaction: req.transaction,
      include: [
        { association: 'treatments', include: [{ association: 'service' }] },
        { association: 'prescriptions', include: [{ association: 'medicine' }] },
        { association: 'dentist', attributes: ['id', 'full_name'] },
        { association: 'patient' },
      ],
    });

    return successResponse(res, created, 'Tạo hồ sơ bệnh án thành công', 201);
  } catch (error) {
    console.error('createMedicalRecord error:', error.name);
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, error.status || (['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500));
  }
};

/**
 * PUT /api/medical-records/:id
 * Cập nhật hồ sơ bệnh án
 */
const updateMedicalRecord = async (req, res) => {
  try {
    const {record,appointment}=await require('../services/post-visit.service').lockRecord(req.params.id,req.transaction);
    // Chỉ bác sĩ tạo hoặc admin mới được chỉnh sửa
    if (record.dentist_id !== req.user.id && !req.userRoles.includes('admin')) {
      return errorResponse(res, 'Không có quyền chỉnh sửa hồ sơ này', 403);
    }

    const closed = appointment?.status === 'completed' || (!appointment && record.status === 'completed');
    if (closed && req.body.status === 'draft') return errorResponse(res,'Lượt khám đã hoàn thành, không thể chuyển bệnh án về bản nháp',409);
    if (closed && (record.dentist_id !== req.user.id || !req.userRoles.includes('dentist'))) return errorResponse(res,'Chỉ bác sĩ phụ trách được điều chỉnh bệnh án đã hoàn tất',403);
    if (closed && req.body.complete_visit === true) return successResponse(res,record,'Lượt khám đã hoàn tất');
    if (closed && !req.body.amendment_reason?.trim()) return errorResponse(res,'Cần ghi lý do điều chỉnh bệnh án đã hoàn tất',409);
    if (await require('../models').Invoice.count({where:{medical_record_id:record.id},transaction:req.transaction})) return errorResponse(res,'Bệnh án đã lập hóa đơn, không thể sửa',409);
    const { chief_complaint, examination_notes, diagnosis, treatment_plan, dental_chart,
      blood_pressure, notes, follow_up_date, status } = req.body;

    const effectiveDiagnosis=diagnosis===undefined?record.diagnosis:diagnosis;
    if((status||record.status)==='completed'&&(typeof effectiveDiagnosis!=='string'||!effectiveDiagnosis.trim()))return errorResponse(res,'Cần nhập chẩn đoán trước khi hoàn thiện bệnh án',400);
    const changes = {chief_complaint, examination_notes, diagnosis, treatment_plan, dental_chart,
      blood_pressure, notes, follow_up_date, status};
    await record.update(changes, {transaction:req.transaction});
    if (closed) await audit(req, 'medical_record.amended', 'medical_record', record.id, {
      reason: req.body.amendment_reason.trim(),
      fields: [...Object.keys(changes).filter(field=>changes[field]!==undefined), ...['treatments','prescriptions'].filter(field=>req.body[field]!==undefined)],
    }, req.transaction);
    await require('../services/clinical.service').replaceDetails(record,req.body,req.transaction);
    if(req.body.complete_visit===true)await require('../services/post-visit.service').completeVisit(req,record,req.transaction);

    return successResponse(res, record, 'Cập nhật hồ sơ bệnh án thành công');
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, error.status || (['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500));
  }
};

module.exports = { getAllMedicalRecords, getPatientRecords, getMedicalRecordById, createMedicalRecord, updateMedicalRecord };
