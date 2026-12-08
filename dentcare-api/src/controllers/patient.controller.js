const access=require('../services/rbac.service');
'use strict';
const { Patient, Appointment } = require('../models');
const { successResponse, errorResponse, generateTimestampCode } = require('../utils/helpers');
const { Op } = require('sequelize');

/**
 * GET /api/patients
 */
const getPatients = async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    if ((req.rbac ? access.assigned(req,'patients') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin'))) {
      const appointments = await Appointment.findAll({where:{dentist_id:req.user.id},attributes:['patient_id'],raw:true});
      where.id = { [Op.in]: appointments.map(a=>a.patient_id) };
    }
    if (search) {
      where[Op.or] = [
        { full_name: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } },
        { patient_code: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
      ];
    }

    const { rows, count } = await Patient.findAndCountAll({
      where,
      ...(req.userRoles.includes('cashier') && !req.userRoles.includes('admin') ? {attributes:['id','patient_code','full_name','phone','email','date_of_birth','gender','address']} : {}),
      include: [{ association: 'account', attributes: ['id', 'email', 'avatar_url', 'is_active'] }],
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
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

/**
 * GET /api/patients/:id
 */
const getPatientById = async (req, res) => {
  try {
    const doctorScope = (req.rbac ? access.assigned(req,'patients') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin'));
    if (doctorScope && !await Appointment.count({where:{patient_id:req.params.id,dentist_id:req.user.id}})) return errorResponse(res,'Không có quyền truy cập bệnh nhân',403);
    const patient = await Patient.findByPk(req.params.id, {
      include: [
        { association: 'account', attributes: ['id', 'email', 'avatar_url'] },
        {
          association: 'appointments',
          ...(doctorScope ? {where:{dentist_id:req.user.id}} : {}),
          include: [{ association: 'dentist', attributes: ['id', 'full_name'] }],
          order: [['appointment_date', 'DESC']],
          limit: 5,
        },
        {
          association: 'medicalRecords',
          ...(doctorScope ? {where:{dentist_id:req.user.id}} : {}),
          include: [
            { association: 'treatments', include: [{ association: 'service' }] },
            { association: 'dentist', attributes: ['id', 'full_name'] },
          ],
          order: [['visit_date', 'DESC']],
          limit: 10,
        },
      ],
    });
    if (!patient) return errorResponse(res, 'Không tìm thấy bệnh nhân', 404);
    return successResponse(res, patient);
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

/**
 * POST /api/patients
 */
const createPatient = async (req, res) => {
  try {
    const { full_name, phone, email, date_of_birth, gender, address, blood_type, allergies, medical_notes,
      emergency_contact_name, emergency_contact_phone } = req.body;

    const patient = await Patient.create({
      patient_code: generateTimestampCode('BN'),
      full_name, phone, email, date_of_birth, gender, address, blood_type,
      allergies, medical_notes, emergency_contact_name, emergency_contact_phone,
    });

    return successResponse(res, patient, 'Tạo hồ sơ bệnh nhân thành công', 201);
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

/**
 * PUT /api/patients/:id
 */
const updatePatient = async (req, res) => {
  try {
    if ((req.rbac ? access.assigned(req,'patients') : req.userRoles.includes('dentist') && !req.userRoles.includes('admin')) && !await Appointment.count({where:{patient_id:req.params.id,dentist_id:req.user.id}})) return errorResponse(res,'Không có quyền cập nhật bệnh nhân',403);
    const patient = await Patient.findByPk(req.params.id);
    if (!patient) return errorResponse(res, 'Không tìm thấy bệnh nhân', 404);

    const { full_name, phone, email, date_of_birth, gender, address, blood_type,
      allergies, medical_notes, emergency_contact_name, emergency_contact_phone } = req.body;

    await patient.update({
      full_name, phone, email, date_of_birth, gender, address, blood_type,
      allergies, medical_notes, emergency_contact_name, emergency_contact_phone,
    });

    return successResponse(res, patient, 'Cập nhật thành công');
  } catch (error) {
    return errorResponse(res, error.name?.startsWith('Sequelize') ? 'Dữ liệu không hợp lệ hoặc không thể lưu' : error.message, ['SequelizeValidationError','SequelizeUniqueConstraintError','SequelizeForeignKeyConstraintError'].includes(error.name) ? 400 : 500);
  }
};

module.exports = { getPatients, getPatientById, createPatient, updatePatient };
