'use strict';
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { tokenIssuer } = require('../utils/helpers');

/**
 * Middleware xác thực JWT Access Token
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Không tìm thấy token xác thực' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { issuer: tokenIssuer() });

    const user = await User.findByPk(decoded.id, {
      include: [
        {
          association: 'roles',
          attributes: ['name', 'display_name'],
          through: { attributes: [] },
        },
      ],
    });

    if (!user) {
      return res.status(401).json({ success: false, message: 'Tài khoản không tồn tại' });
    }
    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Tài khoản đã bị khóa' });
    }

    if (decoded.sid && !require('../services/session.service').has(user, decoded.sid)) return res.status(401).json({ success: false, message: 'Phiên đã đăng xuất hoặc hết hạn' });
    req.sessionId = decoded.sid || null;
    req.user = user;
    req.userRoles = user.roles.map((r) => r.name.toLowerCase() === 'doctor' ? 'dentist' : r.name.toLowerCase());
    if (require('../services/rbac.service').enabled()) {
      const access=require('../services/rbac.service');
      req.rbac=await access.load(user.id);
      access.guard(req);
      const json=res.json.bind(res);
      res.json=value=>json(access.sanitize(req,value));
    }
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token đã hết hạn', code: 'TOKEN_EXPIRED' });
    }
    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') return res.status(401).json({ success: false, message: 'Token không hợp lệ' });
    return next(error);
  }
};

/**
 * Middleware kiểm tra quyền theo role (RBAC)
 * @param  {...string} roles - Danh sách role được phép truy cập
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (req.rbac?.staff && req.permissionChecked) return next();
    if (!req.userRoles) {
      return res.status(403).json({ success: false, message: 'Chưa xác thực' });
    }
    const hasRole = roles.some((role) => req.userRoles.includes(role));
    if (!hasRole) {
      return res.status(403).json({
        success: false,
        message: `Bạn không có quyền thực hiện thao tác này. Yêu cầu role: ${roles.join(' | ')}`,
      });
    }
    next();
  };
};

module.exports = { authenticate, authorize };
