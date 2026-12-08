'use strict';
const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');
const tokenIssuer = () => { const db = require('../config/sequelize'); return 'dentcare:' + db.getDialect() + ':' + db.getDatabaseName(); };

/**
 * Tạo Access Token (ngắn hạn)
 */
const generateAccessToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '15m', issuer: tokenIssuer(),
  });
};

/**
 * Tạo Refresh Token (dài hạn)
 */
const generateRefreshToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d', issuer: tokenIssuer(),
    jwtid: crypto.randomUUID(),
  });
};

/**
 * Verify Refresh Token
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET, { issuer: tokenIssuer() });
};

/**
 * Tạo mã ngẫu nhiên (dùng cho mã OTP, mã hóa đơn, v.v.)
 */
const generateCode = (prefix = '', length = 6) => {
  const chars = '0123456789';
  let code = prefix;
  for (let i = 0; i < length; i++) {
    code += chars[crypto.randomInt(chars.length)];
  }
  return code;
};

/**
 * Tạo mã có timestamp prefix (ví dụ: APT20240101001)
 */
const generateTimestampCode = (prefix = '') => {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = crypto.randomBytes(4).toString('hex');
  return `${prefix}${dateStr}${randomSuffix}`;
};

/**
 * Format response chuẩn
 */
const successResponse = (res, data, message = 'Thành công', statusCode = 200, meta = null) => {
  const response = { success: true, message, data };
  if (meta) response.meta = meta;
  return res.status(statusCode).json(response);
};

const errorResponse = (res, message = 'Đã có lỗi xảy ra', statusCode = 500, errors = null) => {
  if(statusCode>=500)message='Không thể xử lý yêu cầu. Vui lòng thử lại hoặc liên hệ quản trị viên.';
  const response = { success: false, message };
  if (errors) response.errors = errors;
  return res.status(statusCode).json(response);
};

const clinicDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: process.env.CLINIC_TIMEZONE || 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

module.exports = {
  tokenIssuer,
  clinicDate,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateCode,
  generateTimestampCode,
  successResponse,
  errorResponse,
};
