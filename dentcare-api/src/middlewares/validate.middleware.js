'use strict';
const { validationResult } = require('express-validator');

/**
 * Middleware kiểm tra kết quả validation từ express-validator
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().reduce((acc, error) => {
      if (!acc[error.path]) acc[error.path] = [];
      acc[error.path].push(error.msg);
      return acc;
    }, {});

    return res.status(422).json({
      success: false,
      message: 'Dữ liệu không hợp lệ',
      errors: formattedErrors,
    });
  }
  next();
};

module.exports = { validate };
