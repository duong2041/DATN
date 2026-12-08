'use strict';
const { User, Role, UserRole, Patient } = require('../models');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateCode,
  generateTimestampCode,
  successResponse,
  errorResponse,
} = require('../utils/helpers');
const { sendResetPasswordOTP } = require('../services/email.service');
const { Op } = require('sequelize');
const sessionService = require('../services/session.service');

/**
 * POST /api/auth/register
 * Đăng ký tài khoản khách hàng (role: customer)
 */
const register = async (req, res) => {
  try {
    const { full_name, password, date_of_birth, gender } = req.body;
    const email = req.body.email.toLowerCase();
    const phone = req.body.phone?.replace(/^\+?84/, '0');
    const transaction = req.transaction;

    // Serialize public sign-ups so concurrent submissions cannot claim the same phone.
    const customerRole = await Role.findOne({
      where: { name: 'customer' }, transaction, lock: transaction.LOCK.UPDATE,
    });
    if (!customerRole) return errorResponse(res, 'Chưa cấu hình vai trò khách hàng', 400);

    const sequelize = User.sequelize;
    const emailTaken = await User.count({
      where: sequelize.where(sequelize.fn('LOWER', sequelize.col('email')), email), transaction,
    });
    const phoneTaken = phone && await User.count({
      where: { phone: { [Op.in]: [phone, '84' + phone.slice(1), '+84' + phone.slice(1)] } }, transaction,
    });
    if (emailTaken && phoneTaken) return errorResponse(res, 'Email và số điện thoại đã được sử dụng', 400);
    if (emailTaken) return errorResponse(res, 'Email đã được sử dụng', 400);
    if (phoneTaken) return errorResponse(res, 'Số điện thoại đã được sử dụng', 400);

    const user = await User.create({
      full_name,
      email,
      phone,
      password_hash: password,
      date_of_birth,
      gender,
    }, { transaction: req.transaction });

    await UserRole.create({ user_id: user.id, role_id: customerRole.id }, { transaction });
    await Patient.create({ user_id: user.id, patient_code: generateTimestampCode('BN'), full_name, phone: phone || '', email, date_of_birth, gender }, { transaction });
    const { accessToken, refreshToken } = await sessionService.issue(user.id, { transaction: req.transaction });
    await require('../services/follow-up-email.service.cjs').enqueueWelcome(user,req.transaction);

    return successResponse(res, {
      user: user.toJSON(),
      accessToken,
      refreshToken,
    }, 'Đăng ký thành công', 201);
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError' && Object.hasOwn(error.fields || {}, 'email')) {
      return errorResponse(res, 'Email đã được sử dụng', 400);
    }
    console.error('Register error:', error);
    return errorResponse(res, 'Đăng ký thất bại: ' + error.message);
  }
};

/**
 * POST /api/auth/login
 * Đăng nhập (tất cả roles)
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({
      where: { email },
      include: [{
        association: 'roles',
        attributes: ['name', 'display_name'],
        through: { attributes: [] },
      }],
    });

    if (!user || !(await user.comparePassword(password))) {
      return errorResponse(res, 'Email hoặc mật khẩu không đúng', 401);
    }

    if (!user.is_active) {
      return errorResponse(res, 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.', 403);
    }

    const roles = user.roles.map((r) => r.name);
    const tokenPayload = { id: user.id, email: user.email, roles };

    const { accessToken, refreshToken } = await sessionService.issue(user.id, { lastLogin: true });

    return successResponse(res, {
      user: await require('../services/rbac.service').present(user),
      accessToken,
      refreshToken,
    }, 'Đăng nhập thành công');
  } catch (error) {
    console.error('Login error:', error);
    return errorResponse(res, 'Đăng nhập thất bại');
  }
};

/**
 * POST /api/auth/refresh-token
 * Làm mới Access Token bằng Refresh Token
 */
const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) return errorResponse(res, 'Refresh token là bắt buộc', 400);

    const decoded = verifyRefreshToken(token);
    const { accessToken: newAccessToken, refreshToken: newRefreshToken } = await sessionService.issue(decoded.id, { rotateToken: token });

    return successResponse(res, { accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch {
    return errorResponse(res, 'Refresh token không hợp lệ hoặc đã hết hạn', 401);
  }
};

/**
 * POST /api/auth/logout
 */
const logout = async (req, res) => {
  try {
    if (req.sessionId) await sessionService.revoke(req.user.id, req.sessionId);
    else if (req.body?.refreshToken) { const decoded = verifyRefreshToken(req.body.refreshToken); if (decoded.id !== req.user.id) return errorResponse(res, 'Phiên không hợp lệ', 401); await sessionService.revoke(req.user.id, decoded.sid || 'legacy:' + sessionService.hash(req.body.refreshToken)); }
    else { const legacy = sessionService.sessions(req.user.refresh_token).find(s => s.sid.startsWith('legacy:')); if (legacy) await sessionService.revoke(req.user.id, legacy.sid); }
    return successResponse(res, null, 'Đăng xuất thành công');
  } catch {
    return errorResponse(res);
  }
};

/**
 * POST /api/auth/forgot-password
 * Gửi OTP qua email
 */
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ where: { email } });

    // Luôn trả về 200 để tránh email enumeration
    if (!user) {
      return successResponse(res, null, 'Nếu email tồn tại, bạn sẽ nhận được OTP qua email');
    }

    const otp = generateCode('', 6);
    const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 phút

    await user.update({
      reset_password_token: otp,
      reset_password_expires: expires,
    });

    try {
      await sendResetPasswordOTP({ to: email, name: user.full_name, otp });
    } catch (emailErr) {
      console.error('Email send error:', emailErr);
    }

    return successResponse(res, null, 'Nếu email tồn tại, bạn sẽ nhận được OTP qua email');
  } catch {
    return errorResponse(res);
  }
};

/**
 * POST /api/auth/reset-password
 * Đặt lại mật khẩu bằng OTP
 */
const resetPassword = async (req, res) => {
  try {
    const { email, otp, new_password } = req.body;

    const user = await User.findOne({
      where: {
        email,
        reset_password_token: otp,
        reset_password_expires: { [Op.gt]: new Date() },
      },
    });

    if (!user) {
      return errorResponse(res, 'OTP không hợp lệ hoặc đã hết hạn', 400);
    }

    await user.update({
      password_hash: new_password,
      refresh_token: null,
      reset_password_token: null,
      reset_password_expires: null,
    });

    return successResponse(res, null, 'Đặt lại mật khẩu thành công');
  } catch {
    return errorResponse(res);
  }
};

/**
 * GET /api/auth/me
 * Lấy thông tin người dùng hiện tại
 */
const getMe = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      include: [
        { association: 'roles', through: { attributes: [] } },
        { association: 'staffProfile', include: [{ association: 'specialization' }] },
        { association: 'patientProfile' },
      ],
    });
    return successResponse(res, await require('../services/rbac.service').present(user));
  } catch {
    return errorResponse(res);
  }
};

/**
 * PUT /api/auth/change-password
 */
const changePassword = async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    const user = await User.findByPk(req.user.id);

    const isMatch = await user.comparePassword(current_password);
    if (!isMatch) {
      return errorResponse(res, 'Mật khẩu hiện tại không đúng', 400);
    }

    await user.update({ password_hash: new_password, refresh_token: null });
    return successResponse(res, null, 'Đổi mật khẩu thành công');
  } catch {
    return errorResponse(res);
  }
};

const updateMe = async (req, res) => {
  try {
    if(req.userRoles.includes('dentist')&&!req.userRoles.includes('admin')) return errorResponse(res,'Chỉ Admin được chỉnh sửa hồ sơ bác sĩ',403);
    const { full_name, phone, date_of_birth, gender, address } = req.body;
    if (typeof full_name !== 'string' || !full_name.trim() || full_name.length > 150 || typeof phone !== 'string' || !/^\+?[0-9 .()-]{8,20}$/.test(phone)) return errorResponse(res, 'Họ tên hoặc số điện thoại không hợp lệ', 400);
    if (gender && !['male','female','other'].includes(gender)) return errorResponse(res, 'Giới tính không hợp lệ', 400);
    if (date_of_birth && new Date(date_of_birth) > new Date()) return errorResponse(res, 'Ngày sinh không được ở tương lai', 400);
    if (address != null && (typeof address !== 'string' || address.length > 1000)) return errorResponse(res, 'Địa chỉ không hợp lệ', 400);
    const changes = { full_name: full_name.trim(), phone, date_of_birth, gender, address };
    await req.user.update(changes, { transaction: req.transaction });
    await Patient.update(changes, { where: { user_id: req.user.id }, transaction: req.transaction });
    const user = await User.findByPk(req.user.id, { include: [{ association: 'roles', through: { attributes: [] } }, { association: 'patientProfile' }], transaction: req.transaction });
    return successResponse(res, user, 'Đã cập nhật hồ sơ');
  } catch { return errorResponse(res, 'Không thể cập nhật hồ sơ', 400); }
};
module.exports = { updateMe, register, login, refreshToken, logout, forgotPassword, resetPassword, getMe, changePassword };
