'use strict';
const { User, Role, UserRole, StaffProfile, Patient } = require('../models');
const { successResponse, errorResponse } = require('../utils/helpers');
const { Op, literal } = require('sequelize');
const access=require('../services/rbac.service');
const legacyUserError=(res,error)=>errorResponse(res,error.name==='SequelizeUniqueConstraintError'?'Email hoặc mã nhân viên đã tồn tại':'Thông tin người dùng hoặc liên kết không hợp lệ',['SequelizeUniqueConstraintError','SequelizeValidationError','SequelizeForeignKeyConstraintError'].includes(error.name)?400:500);

const userError=(res,error)=>error.status?errorResponse(res,error.message,error.status):legacyUserError(res,error);

/**
 * GET /api/users
 * Lấy danh sách nhân viên (admin, hr_manager)
 */
const getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, role, search, is_active, account_type } = req.query;
    if(account_type!==undefined&&!['staff','customer'].includes(account_type))return errorResponse(res,'Nhóm tài khoản không hợp lệ',400);
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if(account_type){
      const customerRole="EXISTS (SELECT 1 FROM user_roles account_ur JOIN roles account_role ON account_role.id=account_ur.role_id WHERE account_ur.user_id=`User`.id AND LOWER(account_role.name) IN ('customer','patient'))";
      const staffRole="EXISTS (SELECT 1 FROM user_roles account_ur JOIN roles account_role ON account_role.id=account_ur.role_id WHERE account_ur.user_id=`User`.id AND LOWER(account_role.name) NOT IN ('customer','patient'))";
      const customerOnly='('+customerRole+' AND NOT '+staffRole+')';
      where[Op.and]=literal(account_type==='customer'?customerOnly:'NOT '+customerOnly);
    }
    if (search) {
      where[Op.or] = [
        { full_name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } },
      ];
    }
    if (is_active !== undefined) where.is_active = is_active === 'true';

    const includeRoles = {
      association: 'roles',
      through: { attributes: [] },
      attributes: ['name', 'display_name'],
    };
    if (role) includeRoles.where = { name: role };

    const { rows: users, count } = await User.findAndCountAll({
      where,
      include: [
        includeRoles,
        {
          association: 'staffProfile',
          include: [{ association: 'specialization', attributes: ['id', 'name'] }],
        },
      ],
      limit: parseInt(limit),
      offset,
      order: [['created_at', 'DESC'], ['id', 'DESC']],
      distinct: true,
    });

    return successResponse(res, users, 'Lấy danh sách người dùng thành công', 200, {
      total: count,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(count / parseInt(limit)),
    });
  } catch (error) {
    console.error('getUsers error:', error);
    return userError(res,error);
  }
};

/**
 * GET /api/users/:id
 */
const getUserById = async (req, res) => {
  try {
    if (!(req.rbac ? access.has(req,'users.view') : req.userRoles.some(r => ['admin','owner','hr_manager'].includes(r))) && Number(req.params.id) !== req.user.id) return errorResponse(res, 'Chỉ được xem hồ sơ nhân viên của chính mình', 403);
    const user = await User.findByPk(req.params.id, {
      include: [
        { association: 'roles', through: { attributes: [] } },
        { association: 'staffProfile', include: [{ association: 'specialization' }] },
      ],
    });
    if (!user) return errorResponse(res, 'Không tìm thấy người dùng', 404);
    return successResponse(res, user);
  } catch (error) {
    return userError(res,error);
  }
};

/**
 * POST /api/users
 * Tạo tài khoản nhân viên (admin, hr_manager)
 */
const createUser = async (req, res) => {
  try {
    const { full_name, email, phone, password, role: requestedRole, gender, date_of_birth, address,
      specialization_id, employee_code, qualification, experience_years, bio,
      consultation_fee, hire_date } = req.body;

    // Legacy clients may still submit patient; all new service accounts use customer.
    const role=requestedRole==='patient'?'customer':requestedRole;
    const canCreateDentist = role === 'dentist' && req.userRoles.includes('hr_manager');
    if (!req.userRoles.includes('admin') && !canCreateDentist && ['admin','owner','hr_manager','dentist'].includes(role)) return errorResponse(res, 'Không có quyền cấp vai trò này', 403);
    const roleRecord = await Role.findOne({ where: { name: role }, transaction: req.transaction });
    if(req.rbac&&!req.rbac.admin&&!canCreateDentist&&!['customer','patient'].includes(role))return errorResponse(res,'Only Admin can assign staff roles when creating accounts',403);
    if (!roleRecord) return errorResponse(res, 'Vai trò không hợp lệ', 400);
    if (!full_name?.trim() || typeof password !== 'string' || password.length < 6) return errorResponse(res, 'Họ tên và mật khẩu hợp lệ là bắt buộc', 400);
    const existing = await User.findOne({ where: { email } });
    if (existing) return errorResponse(res, 'Email đã được sử dụng', 400);

    const user = await User.create({
      full_name, email, phone, password_hash: password, gender, date_of_birth, address,
    }, { transaction: req.transaction });

    if(['customer','patient'].includes(role))await Patient.create({user_id:user.id,patient_code:require('../utils/helpers').generateTimestampCode('BN'),full_name,phone:phone||'',email,gender,date_of_birth,address},{transaction:req.transaction});

    // Gán role

    if (roleRecord) {
      await UserRole.create({ user_id: user.id, role_id: roleRecord.id }, { transaction: req.transaction });
    }

    // Tạo staff profile nếu là nhân viên
    const staffRoles = ['dentist', 'nurse', 'receptionist', 'cashier', 'hr_manager', 'owner'];
    if (staffRoles.includes(role) || (req.rbac && !['admin','customer','patient'].includes(role))) {
      await StaffProfile.create({
        user_id: user.id,
        specialization_id: specialization_id || null,
        employee_code: employee_code || `EMP${Date.now()}`,
        qualification,
        experience_years: experience_years || 0,
        bio,
        consultation_fee,
        hire_date,
        ...(role === 'dentist' ? { is_profile_published: false } : {}),
      }, { transaction: req.transaction });
    }

    const createdUser = await User.findByPk(user.id, {
      transaction: req.transaction,
      include: [
        { association: 'roles', through: { attributes: [] } },
        { association: 'staffProfile', include: [{ association: 'specialization' }] },
      ],
    });

    await require('../services/system.service').audit(req,'account.create','user',user.id,{role},req.transaction);
    return successResponse(res, createdUser, 'Tạo tài khoản thành công', 201);
  } catch (error) {
    console.error('createUser error:', error);
    return userError(res,error);
  }
};

/**
 * PUT /api/users/:id
 * Cập nhật thông tin người dùng
 */
const updateUser = async (req, res) => {
  try {
    if(req.rbac&&req.body.is_active!==undefined){if(typeof req.body.is_active!=='boolean')return errorResponse(res,'is_active must be boolean',400);if(!access.has(req,'users.deactivate'))return errorResponse(res,'Missing account activation permission',403);}
    if(req.rbac)await access.accountGuard(req,Number(req.params.id),null,req.body.is_active,req.transaction);
    const user = await User.findByPk(req.params.id);
    if (!user) return errorResponse(res, 'Không tìm thấy người dùng', 404);

    if (!req.userRoles.includes('admin') && (await user.getRoles()).some(r => ['admin','owner','hr_manager','dentist'].includes(r.name))) return errorResponse(res, 'Không có quyền chỉnh sửa tài khoản này', 403);
    if (req.body.avatar_url !== undefined && (await user.getRoles()).some(r=>r.name==='dentist')) return errorResponse(res,'Vui lòng quản lý ảnh bác sĩ trong Hồ sơ website',400);
    const { full_name, phone, gender, date_of_birth, address, avatar_url, is_active,
      specialization_id, qualification, experience_years, bio, consultation_fee, employee_code, hire_date, is_available_online } = req.body;
    if(user.id===req.user.id&&is_active===false)return errorResponse(res,'Không thể khóa tài khoản đang đăng nhập',400);

    await user.update({ full_name, phone, gender, date_of_birth, address, avatar_url, is_active }, { transaction: req.transaction });

    // Cập nhật staff profile nếu có
    const staffProfile = await StaffProfile.findOne({ where: { user_id: user.id } });
    if (staffProfile) {
      await staffProfile.update({ specialization_id, qualification, experience_years, bio, consultation_fee, employee_code, hire_date, is_available_online }, { transaction: req.transaction });
    }

    await Patient.update({full_name,phone,gender,date_of_birth,address},{where:{user_id:user.id},transaction:req.transaction});
    const updatedUser = await User.findByPk(user.id, {
      transaction: req.transaction,
      include: [
        { association: 'roles', through: { attributes: [] } },
        { association: 'staffProfile', include: [{ association: 'specialization' }] },
      ],
    });

    await require('../services/system.service').audit(req,'account.update','user',user.id,{fields:Object.keys(req.body).filter(k=>!['password','password_hash'].includes(k)),is_active:user.is_active},req.transaction);
    return successResponse(res, updatedUser, 'Cập nhật thành công');
  } catch (error) {
    return userError(res,error);
  }
};

/**
 * DELETE /api/users/:id (soft delete - deactivate)
 */
const deleteUser = async (req, res) => {
  try {
    if(req.rbac)await access.accountGuard(req,Number(req.params.id),null,false,req.transaction);
    const user = await User.findByPk(req.params.id);
    if (!user) return errorResponse(res, 'Không tìm thấy người dùng', 404);
    if (user.id === req.user.id) return errorResponse(res, 'Không thể xóa tài khoản của chính mình', 400);

    await user.update({ is_active: false }, {transaction:req.transaction});
    await require('../services/system.service').audit(req,'account.deactivate','user',user.id,{is_active:false},req.transaction);
    return successResponse(res, null, 'Đã vô hiệu hóa tài khoản');
  } catch (error) {
    return userError(res,error);
  }
};

/**
 * GET /api/users/doctors
 * Lấy danh sách bác sĩ (public + admin)
 */
const getDoctors = async (req, res) => {
  try {
    const { specialization_id } = req.query;
    const roleInclude = {
      association: 'roles',
      where: { name: 'dentist' },
      through: { attributes: [] },
    };

    const staffInclude = {
      association: 'staffProfile',
      where: { is_available_online: true },
      attributes:['specialization_id','qualification','experience_years','bio','consultation_fee','is_available_online','is_profile_published'],
      include: [{ association: 'specialization' }],
    };
    if (specialization_id) staffInclude.where.specialization_id = specialization_id;

    const doctors = await User.findAll({
      where: { is_active: true },
      include: [roleInclude, staffInclude],
      attributes: ['id', 'full_name', 'avatar_url', 'email', 'phone'],
    });

    return successResponse(res, doctors.map(doctor=>{const data=doctor.toJSON();if(!data.staffProfile.is_profile_published){data.avatar_url=null;data.staffProfile={specialization_id:data.staffProfile.specialization_id,specialization:data.staffProfile.specialization,is_available_online:data.staffProfile.is_available_online};}return data;}));
  } catch (error) {
    return userError(res,error);
  }
};

/**
 * POST /api/users/avatar
 * Upload avatar cho user hiện tại
 */
const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return errorResponse(res, 'Vui lòng chọn file hình ảnh', 400);
    }
    const avatarUrl = `/uploads/${req.file.filename}`;
    const user = await User.findByPk(req.user.id);
    if (user) {
      await user.update({ avatar_url: avatarUrl });
    }
    return successResponse(res, { avatar_url: avatarUrl }, 'Cập nhật ảnh đại diện thành công');
  } catch (error) {
    return userError(res,error);
  }
};

module.exports = { getUsers, getUserById, createUser, updateUser, deleteUser, getDoctors, uploadAvatar };
